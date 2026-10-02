# Worked example: counting a duplicated event twice

This performs exercise 1.3 from [../EXERCISES.md](../EXERCISES.md) — break the
reducer's idempotency — exactly once, as a model of the loop: predict, break,
observe, revert. If you are doing the exercise, run your own experiment before
reading past "Predict first"; the point is your prediction, not this
transcript.

Everything here is pure TypeScript in `packages/core`; no database, no app,
nothing outside the vitest suite is touched. Environment note, stated
honestly: this run used Node 22.16 although `.nvmrc` asks for 24 — pnpm
prints an engine warning and continues; all suites passed on the clean tree.

Baseline on a clean tree:

```
pnpm --filter @aral/core test
# Test Files  17 passed (17)
#      Tests  193 passed (193)   (~68s on the reference machine)
```

## Predict first

The dedupe under attack is one line in `reduceEvents`
(`packages/core/src/events.ts`, inside the fold loop):

```ts
if (seenIds.has(ev.id)) continue;
```

With it gone, a duplicated id is processed twice. But the second pass is not
a simple doubling: by then `completed` already contains the lesson, so the
reducer *derives* the duplicate as a replay — XP clamped to `PRACTICE_XP`
(5), no second first-time completion, no second perfect, but
`lessonsCompleted` increments and a heart is refilled.

So for the targeted test (`events.test.ts:82`, "counts an event with a
repeated id only once (client retry idempotency)": one perfect 10-XP
completion sent twice):

- `xpTotal`: 10 + 5 (duplicate-as-replay) + quest rewards — the
  `expect(p.xpTotal).toBe(10 + questXpTotal(p))` assertion fails first.
- `lessonsCompleted`: 2, not 1 — would fail next.
- `perfectLessons`: still 1 (`perfect && !replay`) — that assertion would
  pass.

And the golden snapshot suite (`events.golden.test.ts`) must fail in **all**
its cases: its ~410-event fixture deliberately contains duplicate ids ("some
re-sent with a different payload"), and it byte-compares the whole derived
state in three timezones, full fold and baseline+overlay both. Order
independence should *still* hold (the sort is deterministic; dupes are
counted twice in any order), but the test asserts against the committed
golden bytes, so it fails anyway.

Prediction: 1 failure in `events.test.ts`, 7 in `events.golden.test.ts`,
everything else green.

## The break

The minimal disabling edit, recorded exactly:

```diff
--- packages/core/src/events.ts
-    if (seenIds.has(ev.id)) continue;
+    if (false && seenIds.has(ev.id)) continue;
```

## What actually happened

`pnpm --filter @aral/core test`, run twice with the break in. Both runs
identical: 185 pass, 8 fail — exactly the predicted set. Trimmed real output:

```
❯ src/events.test.ts (39 tests | 1 failed)
  × reduceEvents > counts an event with a repeated id only once (client retry idempotency)
    → expected 23 to be 18 // Object.is equality
❯ src/events.golden.test.ts (7 tests | 7 failed)
  × reduceEvents golden snapshot > full fold is byte-identical in Asia/Manila
    → expected '{"xpTotal":2606,"completedLessonIds":…' to be '{"xpTotal":2546,"completedLessonIds":…'
  × reduceEvents golden snapshot > baseline + overlay fold is byte-identical in Asia/Manila
    → expected '{"xpTotal":2735,…' to be '{"xpTotal":2725,…'
  × … full fold is byte-identical in America/Los_Angeles        (2584 vs 2501)
  × … baseline + overlay fold … in America/Los_Angeles          (2755 vs 2730)
  × … full fold is byte-identical in Not/AZone                  (2601 vs 2541)
  × … baseline + overlay fold … in Not/AZone                    (2736 vs 2726)
  × reduceEvents golden snapshot > input order does not matter  (2606 vs 2546)

 Test Files  2 failed | 15 passed (17)
      Tests  8 failed | 185 passed (193)
```

Reading the numbers back against the prediction:

- `expected 23 to be 18`: the fold produced 15 XP (10 first-time + 5
  duplicate-as-replay) plus quest rewards; the replay derivation turned
  "count twice" into "count once and a bit" — quieter than a naive doubling,
  which is exactly why a targeted assertion exists rather than trusting
  someone to notice inflated XP.
- The golden deltas differ per timezone (60, 83, 60 XP on the full fold)
  because duplicate-as-replay lands on different local days in different
  zones, moving quest payouts. One broken line, three different wrong
  answers — the duplicated facts interact with day boundaries.
- The overlay folds drift by *less* (10 XP) than the full folds: duplicates
  split across the baseline/overlay halves are deduplicated by the Postgres-
  style split itself, masking most of the damage. A client that only ever
  folded small outboxes over baselines could carry this bug for a long time
  — the full-stream fold on the server is where it compounds.

Also worth noticing: 185 tests still passed. The grading, streak, hearts,
session and quest logic are all "correct" while the account totals are
wrong. Suite-level green minus one invariant is the realistic shape of this
failure, not a wall of red.

## Why the other dedupe layer cannot save this

The server inserts events with `.onConflictDoNothing()` on the id primary key
(`apps/api/src/routes/sync.ts:43`), so a *retried batch* never stores a
duplicate row. But the reducer's `seenIds` is the only dedupe that protects
a duplicate already inside one fold's input: the mobile client folds
`[...outbox, ...unsaved]` over a baseline
(`apps/mobile/src/lib/progress.tsx:104`), and the write queue's whole safety
argument ("retrying is safe", `apps/mobile/src/lib/write-queue.ts`) leans on
ids being idempotent *somewhere*. Each layer covers a window the other
cannot reach — the same two-layer shape as the Postgres key + reducer pair
on the server.

## Restore and confirm

```
git checkout -- packages/core/src/events.ts
pnpm --filter @aral/core test   # Test Files 17 passed (17) / Tests 193 passed (193)
git status --short              # clean
```

## Doing this yourself

1. Clean tree. Baseline: `pnpm --filter @aral/core test` (193 pass).
2. Write your prediction down first — which assertions, and what the
   duplicate turns *into* (not just "counts twice").
3. Apply the one-line break to `packages/core/src/events.ts` only.
4. Run the core suite twice; expect the same 8 failures both times.
5. `git checkout -- packages/core/src/events.ts`, rerun, confirm green and
   `git status` clean.

Never leave the break in, never commit it, and do not "fix" a red golden
test by regenerating the snapshot — the committed bytes are the
counterexample detector, and regenerating them is how this bug would ship.
