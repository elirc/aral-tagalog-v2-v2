# Code tour: the offline progress promise, end to end

This tour follows a single promise through every layer of the system:

> **An exercise answered on the phone with no network counts exactly once —
> on the device immediately, and in the server account when connectivity
> returns. Nothing is lost, nothing is double-counted, and both sides agree
> on the result.**

Read it with the files open. Line numbers were checked against the tree this
tour was written from; if they drift, search for the quoted symbol instead.
No running database is needed for anything here — every test this tour cites
runs with `pnpm --filter <pkg> test` on a plain checkout (after
`pnpm install` and `pnpm content:build`).

The same walk works for other promises in this repo — "a client cannot farm
XP by lying in its events", "a half-downloaded content version is never
adopted", "switching accounts never leaks one account's progress into
another" — and tracing one of those yourself is exercise 1.6 in
[EXERCISES.md](EXERCISES.md).

## 0. Set the scene

A learner finishes a lesson in airplane mode. The completion screen shows XP,
the streak ticks, hearts update. Hours later the phone finds wifi, and the
same numbers appear in their account on the web. Between those two moments
sit a SQLite outbox, a retry loop, a validation layer, a Postgres insert, and
one pure function run on both sides. Every step below exists because some
step before it is allowed to fail or repeat.

Before reading on, predict: if the phone crashes *after* the server accepts a
batch but *before* the phone hears the response, what stops that lesson from
counting twice? (There are two independent answers. The tour reaches both.)

## 1. A finished session becomes exactly one event

- `apps/mobile/src/components/LessonPlayer.tsx:112` — the completion effect
  calls `buildCompletionEvent({ session, lessonId, practice, now, id: newEventId() })`
  and hands the result to `addEvents` (line 114). One session, one event.
- `apps/mobile/src/lib/completion.ts:21` — `buildCompletionEvent` produces a
  `lesson_completed` event: the XP the client *claims* (`sessionXp`), the
  perfect flag, missed/mastered exercise ids, `maxCombo`. Note what it is:
  a record of what happened on the device, not a command to the server.
- `apps/mobile/src/lib/progress.tsx:158` — `newEventId()`: a client-generated
  UUID. This id is the identity of the fact "this session happened", and it
  is minted *once*, at the source. Every dedupe downstream keys on it
  (`packages/core/src/events.ts:11` calls it "the idempotency key for sync").
- The event type itself: `packages/core/src/events.ts:15` — `ProgressEvent`,
  five variants, each commented with why a replay of it is harmless.

## 2. The event survives the next crash: write queue → SQLite outbox

- `apps/mobile/src/lib/progress.tsx:109` — `addEvents` pushes into a write
  queue, never straight into SQLite, and never throws into the press handler.
- `apps/mobile/src/lib/write-queue.ts` — `createWriteQueue`: a failed SQLite
  write (disk full, locked db) keeps the batch in memory, in order, retried on
  the next add/flush/30-second tick. The header comment names the two crashes
  this replaced. Retrying is declared safe *because* of the id: the outbox
  insert is `INSERT OR IGNORE` and the server dedupes by id.
- `apps/mobile/src/lib/storage.ts:154` — `outboxAdd` wraps
  `insertEvents` (line 143): `INSERT OR IGNORE INTO outbox (id, payload, …)`.
  The outbox table (line 20) is the durable truth on the device: auth,
  baseline and outbox all live in one SQLite file.
- Pinned by: `apps/mobile/src/lib/write-queue.test.ts:25` — "retries in
  order, without duplicates, and lands each event once".

Predict before step 3: the UI must show the finished lesson *now*, including
events that are still only in the in-memory queue. Where does that state come
from, if not from a server?

## 3. The same reducer runs locally, over baseline + outbox

- `apps/mobile/src/lib/progress.tsx:104` — displayed progress is
  `reduceEvents([...outbox, ...unsaved], deviceTz(), Date.now(), baseline)`:
  the last server-acknowledged baseline, overlaid with everything not yet
  acknowledged. No separate "local progress" code path exists.
- `packages/core/src/events.ts:123` — `reduceEvents`, the heart of the
  promise. Four properties matter here, each a line you can point at:
  1. **Order-independence** — events are sorted by `occurredAt`, tie-broken
     by id (line 131), so the fold is deterministic for the same event *set*
     however batches arrive.
  2. **Idempotency** — `seenIds` (line 155): a repeated id is skipped, so a
     retried event counts once *even inside a single fold*.
  3. **Clock honesty** — future timestamps are clamped to `now` (line 161);
     streaks trust the device's local day, not the server's.
  4. **Derived, not claimed** — line 170: whether a completion is a replay is
     *derived* from `completed.has(ev.lessonId)`, not read from the event's
     `practice` flag. The comment explains the XP-farming exploit that
     trusting the flag allowed
     ([journal entry 07](../journal/07-closing-the-xp-farming-exploit-in-the-reducer.md)).
- Pinned by: `packages/core/src/events.test.ts:33` (order-independent),
  `:82` (repeated id counts once), `:97` (equal-timestamp determinism),
  `:450` ("folds an outbox over a baseline to the same place as one full
  fold" — the overlay path and the from-scratch path must agree), and the
  golden snapshot suite `packages/core/src/events.golden.test.ts` (~410
  seeded events with duplicate ids and out-of-order timestamps, byte-compared
  in three timezones, one of them deliberately invalid).

## 4. Upload: at-least-once, one writer, account-fenced

- `apps/mobile/src/lib/progress.tsx:119` — a 2-second debounce after any
  outbox change, plus a 30-second tick and an app-foreground hook, call
  `syncNow()`. Triggers are cheap because the worker serializes them.
- `apps/mobile/src/lib/sync-worker.ts:78` — `drain()`: one network writer.
  `syncNow` during a flight sets `requested`; the loop re-reads the outbox
  (500-event batches, line 83) until it is empty. On failure the outbox is
  *kept* — this is an at-least-once pipeline by design, and the comment at
  line 99 says which failures retry and which require a login.
- `apps/mobile/src/lib/sync-worker.ts:81` — `generation` is captured before
  each attempt and re-checked after every await. A response that arrives
  after logout or an account switch is discarded, not applied to the wrong
  account. The same fence guards the token refresh (line 90).
- Pinned by: `apps/mobile/src/lib/sync-worker.test.ts:68` (overlapping
  triggers serialize, every batch drains), `:81` (events appended mid-flight
  are included), `:93` and `:105` (late responses after logout/switch are
  discarded), `:162` ("keeps offline changes for the next attempt").

## 5. The server gate: validate each event, never the batch

- `apps/api/src/routes/sync.ts:23` — `POST /sync`, the *only* write path for
  progress (no endpoint sets XP or streaks directly). The route is short on
  purpose; everything interesting is in two pure helpers.
- `apps/api/src/sync-validation.ts:99` — `sanitizeEvents`: per-event Zod
  validation plus clamps on everything a client could lie about — claimed XP
  against the authored lesson catalog, `maxCombo` against the lesson's
  exercise count, future `occurredAt` to now. Invalid events go into
  `rejected`; valid siblings proceed. The route's docblock
  (`apps/api/src/routes/sync.ts:16`) explains why rejecting the whole batch
  would let one malformed event wedge a client's outbox forever (the
  poison-message failure —
  [journal entry 02](../journal/02-sync-poison-messages.md)), and the comment
  above `timestampSchema` (`sync-validation.ts:9`) shows the subtle version:
  a value Postgres rejects would 500 the whole insert.
- `apps/api/src/routes/sync.ts:43` — `.onConflictDoNothing()` on the insert:
  the event id is the primary key, so a batch retried after a lost response
  inserts nothing new. This is the first answer to the step-0 question —
  the database refuses the duplicate.
- Pinned by: `apps/api/src/sync-validation.test.ts` — 27 tests over batch
  handling, XP clamping, combo bounds, timestamps (all pure, no database),
  and `apps/api/src/app.test.ts` for the route behaviour.

## 6. The merge is a fold: the server runs the same reducer

- `apps/api/src/routes/sync.ts:46` — the response is `accepted`, `rejected`,
  and `progress: await getUserProgress(...)` — the server's derived state,
  which becomes the client's next baseline.
- `apps/api/src/progress.ts:6` — `getUserProgress` selects the user's whole
  event stream ordered by `(occurredAt, id)` — the same order the reducer
  sorts into — and calls the *same* `reduceEvents` from `@aral/core`. There
  is no server-side merge algorithm to diverge from the client, because
  there is no second implementation. "Merging" offline work is just: insert
  the new facts, fold everything.
- This is also the second answer to step 0: even if a duplicate id somehow
  reached the stream twice, `seenIds` in the reducer counts it once. The
  dedupe exists at two independent layers (Postgres primary key, reducer
  fold), and exercise 1.3 breaks the reducer layer to watch the tests that
  own it fail.

## 7. Acknowledgement is atomic on the device

- `apps/mobile/src/lib/sync-worker.ts:132` — after a 200, `commitSync`
  stores the server progress as the new baseline and deletes exactly the
  acknowledged ids from the outbox.
- `apps/mobile/src/lib/storage.ts:171` — `commitSync` does both inside one
  SQLite transaction. The comment is the invariant: "A crash must never
  leave acknowledged events overlaid on their new baseline" — the baseline
  already *contains* those events, so keeping them too would double-count
  locally (the reducer's id dedupe would mask most of it, but hearts and the
  baseline-overlay fallbacks make "mostly masked" the wrong thing to rely on).
- Events added *while* the request was in flight survive: only the sent ids
  are deleted.
- Pinned by: `apps/mobile/src/lib/storage.test.ts:96` ("keeps events added
  after the acknowledged batch") and `:103` ("rolls a baseline update back if
  deleting acknowledged events fails").

## 8. Where the promise stops

Say the boundary honestly, because Tier 3 of [EXERCISES.md](EXERCISES.md)
lives on it:

- **At-least-once + dedupe, not exactly-once.** Delivery can repeat at every
  hop; identity (the client UUID) is what makes repetition harmless. If
  `newEventId()` ever produced colliding ids (see its `Math.random` fallback,
  `apps/mobile/src/lib/progress.tsx:159`), a *distinct* lesson could be
  silently swallowed as a "duplicate" — the system's safety inverts into
  data loss. That trade is exercise 3.1.
- **The server believes clamped claims, it does not re-grade.** Grading
  happens on the device; `sanitizeEvents` bounds how big a lie can be, and
  the reducer derives replays, but a client inventing plausible completions
  within the caps is accepted. Server-authoritative grading would close that
  and cost offline-first. That trade is exercise 3.2.
- **`occurredAt` is the device clock.** Future timestamps are clamped
  (OFF-05), past ones are trusted — a backdated event can still extend a
  streak. The repo chose "streaks are the user's local experience" over
  "streaks are server-provable".
- **Cross-device concurrency is resolved by the fold, not by versions.**
  Two devices syncing the same account interleave their events; the fold is
  deterministic over the union, so both converge — but there is no notion of
  "conflict" surfaced to the user at all. Whether there should be is
  exercise 2.3.

When you can explain why each layer cannot be replaced by another — why the
UI overlay alone can't survive a crash, why the outbox alone can't stop a
double insert, why the Postgres key alone can't fix a duplicate already in
the UI, why the reducer alone can't stop a wedged retry loop — you
understand this system.
