# 01: Progress as an event log, not a row

## Date / commit(s)

2026-07-09 · `bffcb13` "Initial build: Aral Tagalog learning app monorepo". Specified in
`SPEC.md` as DAT-02 ("everything user-progress is event-sourced-lite") and OFF-03 ("server merges
by event, not by state").

## What happened

From the first commit, Aral stored no user state. There's no `xp` column, no `streak` column, no
`completed_lessons` table. The database has one progress table, `progress_events`, and each row
is something that happened: a lesson completed, hearts lost, a goal set. Clients generate each
event with a UUID, append it to a local outbox (localStorage on web, SQLite on mobile), and POST
batches to `/sync`. That's the only write path. Everything a learner sees (XP, streak, hearts,
level, completed lessons, and later the review queue, quests and tier placement) is computed by
folding the event list through one pure function, `reduceEvents`, in `packages/core`. The server
runs that function over the full stream. Each client runs the same function over its unsynced
outbox, on top of the last baseline the server returned.

## The junior move

A `user_progress` row with `xp`, `streak_count`, `streak_last_day`, `hearts`, and a join table
for completed lessons. Endpoints like `POST /lessons/:id/complete` that increment the row. It's
what every CRUD tutorial teaches, it's easy to query, and `/me` is a single `SELECT`.

It looks fine because on day one it *is* fine: one device, always online, one user. The problems
only show up with features the spec already asked for:

- **Offline play on mobile.** Two devices each complete lessons offline, then reconnect. With a
  state row, somebody's write wins and progress is lost, unless you write merge logic per field.
- **Guest mode.** A visitor plays without an account and registers later. With a state row you
  need a "merge guest state into account state" routine, and every new field needs a rule in it.
- **Retries.** A request succeeds on the server but the response is dropped, so the client retries.
  `xp = xp + 15` runs twice.

Each of these is a separate feature with its own bugs.

## The senior move

Make the *fact* the unit of storage and make state a function of the facts. The consequences come
from that one decision:

- **Retries are free.** The event id is the idempotency key. `/sync` inserts with
  `onConflictDoNothing()`, and `reduceEvents` skips duplicate ids in a `seenIds` set as well, so
  a batch counted twice still counts once.
- **Offline merge is free.** Events from two devices are a union, and the reducer sorts by
  `occurredAt` with an id tie-break, so arrival order doesn't matter. Streaks use the device's
  recorded timestamp, not the sync time.
- **Guest mode is free.** A guest's outbox is just events with no account yet. Registering adopts
  them. On web this is `ProgressStorage.adoptGuest`.
- **One rulebook.** Because the fold lives in `packages/core` with no platform dependencies, the
  web app, the mobile app and the API can't disagree about how XP works unless they run different
  versions of the package.

What it commits the project to is just as important, and a senior says it out loud:

1. **Every read is a replay.** `getUserProgress` in `apps/api/src/progress.ts` selects every event
   for the user and folds it, on every `/me` and every `/sync`. The README calls a cache table
   "the escape hatch", and the engineering report (§7.4) sets the threshold: worth doing when a
   heavy user reaches the low tens of thousands of events.
2. **The reducer is a public contract with old versions of itself.** A client folds its outbox on
   top of a *server-provided baseline* that may come from an older deploy. That's why
   `reduceEvents` reads every newer field with `??` fallbacks, and why `events.test.ts` has
   "overlays on an OLD baseline missing the new fields, using ?? fallbacks".
3. **Policy lives in the fold, not in storage.** The stored event is the client's raw claim. That
   was a deliberate choice, and it's what made the fixes in entries 07 and 10 possible without
   rewriting history.
4. **The event shape is defined in more than one place.** `ProgressEvent` is a TypeScript union in
   core, and `eventSchema` is a Zod union in `apps/api/src/sync-validation.ts`. The July ADR
   (`docs/adr-reverse-engineered.md`, ADR-008) calls this "contract triplication" and suggests
   deriving the TS type from one Zod schema. As of today that hasn't been done.

## Evidence

- `packages/core/src/events.ts`: `ProgressEvent`, `UserProgress`, `reduceEvents`, `seenIds`, the
  sort with the id tie-break.
- `packages/db/src/schema.ts`: `progressEvents` (payload `jsonb`, `occurred_at` `bigint`). There's
  no state table.
- `apps/api/src/progress.ts`: `getUserProgress`, which orders by `occurredAt` then `id` and folds.
- `apps/api/src/routes/sync.ts`: `syncRoutes` (insert with `onConflictDoNothing`, then return
  derived progress).
- `apps/web/src/lib/progress.tsx` and `apps/mobile/src/lib/progress.tsx`: both call
  `reduceEvents(outbox, deviceTz(), Date.now(), baseline)`.
- `packages/core/src/events.test.ts`: "overlays local events on a server baseline", "folds an
  outbox over a baseline to the same place as one full fold".
- `docs/adr-reverse-engineered.md`: ADR-003 and ADR-004.

## What it cost / what would prove it wrong

**Cost.** Read latency that grows with history. A reducer that has to stay backward-compatible with
every baseline shape ever shipped. Schema evolution done in code (`??` chains) instead of
migrations. And a steady tax of people new to the repo wanting to "just add an endpoint that sets
XP", which `CLAUDE.md` explicitly forbids.

**What would prove it wrong:**
- `/sync` p95 latency rising with per-user event count before the product has enough users to
  justify a snapshot table. That would mean the replay cost arrived earlier than planned.
- Any observed divergence between a client's displayed XP and the server's for the same event
  set. The test "folds an outbox over a baseline to the same place as one full fold" is the
  property that must hold. If a field ever needs an order-dependent rule the fold can't express
  deterministically, the design is under real strain.
- A feature that fundamentally needs mutable server state, such as leaderboards with decay or
  admin corrections. Event sourcing handles these with compensating events, but if the team keeps
  reaching for `UPDATE`, the model isn't being used.

## Transferable principle

When the same data has to be written from several places that can be offline, retried or late,
store what happened and derive what is. Then accept the bill: replay cost, compatibility with old
snapshots, and a rule that nobody writes state directly.

## Interview angle

"Our progress model was an append-only event log with client-generated UUIDs, folded by one pure
reducer shared by the server and both clients. That gave us idempotent retries, offline merge
and guest-to-account adoption without writing three separate merge features. The cost is that
every read replays history, so I'd know it was time for a snapshot table when `/sync` latency
started tracking event count." Expect the follow-up "why not CRDTs?" The answer: our merge is a
set union plus a deterministic sort. We don't need concurrent edits to the same value to converge,
because the only last-writer-wins field is the daily goal.
