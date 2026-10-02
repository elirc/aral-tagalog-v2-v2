# Exercises: from reading this system to moving its boundaries

Reading finished code teaches less than changing it and watching what breaks.
These exercises are ordered by tier; Tier 1 and 2 items have a **done when**
anchored to real test files so you can check yourself. Work on a throwaway
branch, and before every exercise write your prediction down first — the
learning is in comparing it with what happened.

They complement the per-journal-entry exercises in
[`../exercises/README.md`](../exercises/README.md): those replay *decisions*
(design critiques and reviews); these walk the *code* — break it, extend it,
then argue about where its boundaries belong. Everything below is an
exercise, not a feature request: none of it exists in the repo unless the
text says it does.

Baseline for everything below (no database or Docker needed):

```sh
pnpm install
pnpm content:build
pnpm --filter @aral/core test
pnpm --filter @aral/content test
pnpm --filter @aral/api test      # Postgres integration tests self-skip without TEST_DATABASE_URL
```

All suites must pass before you start and after you finish each exercise.
(On this course's reference run — Node 22.16 against a `.nvmrc` asking for
24, which pnpm warns about but does not block — core was 193/193, content
73/73, api 113 passed / 5 skipped.)

---

## Tier 1 — Break and observe (an hour or two each)

The unit suites are a teaching instrument: break one guarantee on purpose,
predict which tests catch it, run, compare, revert with
`git checkout -- <file>`, rerun green. Never commit a break.

**1.1 Break the grading normalizer.** In `packages/core/src/grading.ts`,
`normalizeAnswer` strips diacritics (the `.normalize("NFD")` + combining-mark
replace at the top). Delete the accent-stripping line only.
*Predict first:* which of the `grading.test.ts` suites fail — and does
anything *outside* grading fail? ("kumustá" vs "kumusta" is the canonical
case.) Would a learner see this as "the app rejected my right answer" or as
something stranger?
*Done when:* `pnpm --filter @aral/core test` fails exactly the assertions you
named in `packages/core/src/grading.test.ts`, you can say which layer owns
answer tolerance (grading, not content, not UI), and the tree is green again.

**1.2 Break the streak day boundary.** In `packages/core/src/streak.ts`,
`applyCompletionDay` treats `diff <= 0` as "already counted". Change it to
`diff < 0`.
*Predict first:* what does a second lesson on the same day now do to the
streak count, and which tests in `packages/core/src/streak.test.ts` and
`packages/core/src/events.test.ts` notice? Does the golden snapshot
(`events.golden.test.ts`) catch it even if the targeted tests didn't exist?
*Done when:* the predicted failures happen, and you can explain why streak
correctness is folded per-event inside `reduceEvents` rather than computed
from `xpByDay` afterwards.

**1.3 Break the reducer's idempotency.** In `packages/core/src/events.ts`,
neutralize the `seenIds` skip (the `if (seenIds.has(ev.id)) continue;` inside
the fold loop).
*Predict first:* a duplicated `lesson_completed` id is now processed twice —
but the second pass sees the lesson as already completed. So what exactly
inflates: completions? XP? perfect count? Which named test fails, and does
the golden snapshot fail too?
*Done when:* you can name the failing assertions before running, and explain
why the system still *mostly* survives this break in production (the
Postgres primary key + `onConflictDoNothing` in `apps/api/src/routes/sync.ts`
is the other dedupe layer) — and what "mostly" leaves out (the client folds
its own outbox; a device-side duplicate never reaches Postgres).
A completed run of this exercise, with real captured output, is in
[worked-examples/duplicate-event-id.md](worked-examples/duplicate-event-id.md) —
do your own run first, then compare how you observed and reported against it.

**1.4 Break ordering determinism.** In `packages/core/src/events.ts`, remove
the id tie-break from the sort (keep `a.occurredAt - b.occurredAt` only).
*Predict first:* which single test in `events.test.ts` is *designed* to catch
this — and will it actually fail every run, given that JavaScript's sort is
stable? What kind of input would make two clients disagree even though both
"sorted by time"?
*Done when:* you can explain the difference between "deterministic for the
same array" and "deterministic for the same event *set*", and why the server
also orders by `(occurredAt, id)` in `apps/api/src/progress.ts` instead of
relying on the reducer's sort alone.

**1.5 Break the replay derivation.** In `packages/core/src/events.ts`, change
the replay check to trust the event: `const replay = ev.practice === true;`
(drop `|| completed.has(ev.lessonId)`).
*Predict first:* you have just reopened a real, shipped exploit
([journal entry 07](../journal/07-closing-the-xp-farming-exploit-in-the-reducer.md)).
Which tests in `events.test.ts` pin it shut? Why is the per-event XP clamp in
`apps/api/src/sync-validation.ts` not enough on its own?
*Done when:* the predicted tests fail, and you can state the rule in one
sentence: the clamp bounds each lie, the derivation bounds the *repetition*.

**1.6 Trace a different promise.** Repeat the
[CODE-TOUR.md](CODE-TOUR.md) walk for **"a half-downloaded content version is
never adopted"**: `saveContentVersion` and `activeContentVersion` in
`apps/mobile/src/lib/storage.ts` → the `complete` flag → pruning → the tests
in `apps/mobile/src/lib/content-update.test.ts`.
*Done when:* you've written a half-page tour in the CODE-TOUR format, with
file:line anchors you verified yourself, including the step where the version
marker is flipped by a statement that also counts the files — and why that is
done *without* a transaction here.

## Tier 2 — Extend inside the existing boundaries (1–3 days each)

Write the failing test *first*, in the style of the suite you are extending.
Pure-TS tests are enough for the core of each; where real UI or a real
database would be needed to finish the job, say so in your notes instead of
claiming it verified.

**2.1 A new exercise type, end to end.** Add `listen_arrange` (hear the
Tagalog audio, arrange the English words) or a type of your own choosing:
union member in `packages/core/src/types.ts`, grading in `grading.ts`,
authoring shape + validation in `packages/content/src/schema.ts`, compiler
support in `compile.ts`, and a player view per app
(`apps/mobile/src/components/exercises/`, web equivalent).
*Covers:* the full content pipeline — the same path every real content
feature took.
*Done when:* new `grading.test.ts` cases cover correct/incorrect/flagged
answers; a sample unit using the type compiles via `pnpm content:build` and
fails compilation when authored wrong (add a `validate.test.ts` case); core,
content and api suites stay green; and your notes state plainly that the two
player views were not device-tested if you didn't run Expo/Next.

**2.2 A content-bundle version migration.** The mobile app hot-swaps newer
bundles downloaded from the API (`apps/mobile/src/lib/content-update.ts`,
`storage.ts`). Simulate a *breaking* bundle-shape change: bump the course
version, rename one field the client reads, and make the client adopt the
new version only when it can actually parse it — otherwise keep serving the
shipped bundle.
*Covers:* versioned-artifact evolution, the "old client, new data" half of
version skew that `sanitizeEvents` already handles for the "new client, old
server" half.
*Done when:* a test in the style of `content-update.test.ts` proves a bundle
with the unknown shape is stored but not adopted (and pruned later), the
existing "incomplete download is never adopted" tests still pass, and you've
written three sentences on why the bundle is immutable-per-version instead
of migrated in place.

**2.3 Surface sync rejections to the learner.** Today `/sync` reports
`rejected` event ids and the clients drop them silently (the outbox clears
either way — see the route docblock). Decide what a learner should see when
progress is rejected, and build the client half: count rejections from the
sync response, surface "some progress could not be synced" once (not on
every retry), and keep the response contract unchanged.
*Covers:* conflict/skew made visible — the UI half of the poison-message
story ([journal entry 02](../journal/02-sync-poison-messages.md); the
server-observability half is that journal's own exercise 02).
*Done when:* a `sync-worker.test.ts`-style test proves rejected ids are
reported to the UI callback exactly once per sync and acknowledged events
still clear; a second test proves a fully-valid batch surfaces nothing; and
your notes say what you deliberately did *not* do (retry rejected events —
why would that be wrong?).

## Tier 3 — Move a boundary (design first, 1–2 weeks each)

These are design exercises with an implementation tail. For each: write a
one-page design note first — two viable alternatives, the conditions under
which your preferred one is wrong, and what evidence would make you revisit —
then build only after the note survives a day. Do one at a time. The
[senior-judgment rubric](../rubric/senior-judgment-rubric.md) is the review
checklist for the note.

**3.1 Outbox delivery semantics: name what you actually have.** The pipeline
is at-least-once with dedupe-by-identity at two layers (Postgres PK +
reducer `seenIds`); nothing is exactly-once, and the whole safety story
hangs on `newEventId()` never colliding — including its `Math.random`
fallback on old Hermes (`apps/mobile/src/lib/progress.tsx:159`).
Design the alternative: (a) server-issued ids with a client sequence number,
or (b) a content-hash identity, or (c) keep UUIDs but detect and alert on
collisions. For each: what new failure appears offline? What happens to the
"guest events join the chosen account" merge in `storage.ts`'s `switchUser`?
*The identity/idempotency theme here is the same one GitJira's version
column and Stockade's reservation keys carry — one idea, three systems.*
*Done when:* the note names the current semantics precisely (at-least-once
delivery, exactly-once *counting*, conditional on id uniqueness), includes a
back-of-envelope collision probability for the fallback path, and proposes
one test that would fail under id collision today — then implement that
test's detector if your design keeps UUIDs.

**3.2 Server-authoritative vs client-authoritative progress.** Today the
device grades and the server bounds the lie (`sanitizeEvents` clamps,
`reduceEvents` derives replays) — client-authoritative with guardrails.
Design the server-authoritative version: the client submits *answers*, the
server grades against the bundle it knows. What dies offline? What happens
to the pure-core property that made this repo testable without Docker? Is
there a hybrid (client-graded offline, server spot-checks on sync) and what
would a spot-check even compare? Argue both sides before choosing.
*Done when:* the note states what the current design actually promises (XP
is bounded, not true; streaks are honest to the device clock, not the
server's), names the one abuse the clamps cannot stop (plausible invented
completions within caps), quantifies roughly what it is worth (XP buys
nothing — no leagues in v1, NG-02 in SPEC.md), and ends with a
recommendation you could defend to the repo's owner.

**3.3 Real auth hardening.** The repo already rotates refresh tokens in
families ([journal entry 05](../journal/05-refresh-token-families-and-the-two-tab-logout.md)).
Pick the next boundary: reuse-detection (a rotated-out token presented again
revokes the family), device-bound sessions, or rate-limited login with
lockout. Keep every existing auth test passing unchanged — identity
hardening must not change authorization behaviour.
*Done when:* the design note names the attack each mechanism stops and the
support cost it adds (locked-out legitimate users, multi-device logout
surprises), the new tests live next to `apps/api/src/routes/auth.test.ts`
and pass without a database where possible, and the old tests are untouched
— that being the point.

---

## Calibration: what "senior" looks like against this repo

You are operating at the level this course teaches toward when you can:

1. Name the promise the sync pipeline makes, unprompted, with the two dedupe
   layers and which failure each one exists for.
2. State evidence at its real strength — "193 core tests pass" is not
   "offline merge is correct"; the golden snapshot pins the reducer's
   behaviour, nothing pins two real devices against one account.
3. Review a change by supplying a concrete counterexample (an input, an
   observed result, a violated promise), and accept a review by turning it
   into a test.
4. Say where the current design stops being right — and what measurement,
   not what opinion, would tell you it has.
