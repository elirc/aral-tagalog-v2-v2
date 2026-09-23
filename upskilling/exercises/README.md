# Exercises: one per journal entry

Each exercise is a **change to attempt**, a **review to perform**, or a **design to critique**,
tied to the matching journal entry. Do them on a throwaway branch (`git switch -c
practice/<entry>`). None should be merged. Where an exercise asks for code, the core suites
(`pnpm --filter @aral/core test`, `@aral/api`, `@aral/content`) are enough to check yourself.
Database-backed checks need `TEST_DATABASE_URL`, or the stack described in `CLAUDE.md`.

**Grading.** Each exercise has three bands. *Basic* means you did the task. *Solid* is what a good
mid-level engineer produces. *Strong* is senior: it names the commitment, the falsifier, and leaves
a mechanism behind. Be strict with yourself. If you're unsure whether you hit a band, you didn't.

Do the exercise **before** re-reading the entry's "senior move".

---

## 01: Event-sourced progress · *design critique*

The owner wants a leaderboard: "top 100 learners by XP this week, updated live." Write a one-page
design that fits the event-sourced model (`reduceEvents`, `/sync` as the only write path, no
direct state endpoints).

- **Basic:** a working design (e.g. derive weekly XP from `xpByDay` on read).
- **Solid:** addresses cost. Folding every user's stream per leaderboard request doesn't scale, so
  you propose a derived projection (a table updated from events) and say how it's rebuilt if the
  reducer changes.
- **Strong:** also says what the projection commits you to (it must be re-derived whenever policy
  changes, as in entries 07 and 10), how you'd detect projection drift from `reduceEvents`, and how
  you'd resist the temptation to write XP directly.

## 02: `/sync` poison messages · *change*

Rejected events are dropped silently on the server. Add server-side observability for them
without changing the response contract: count rejections by reason (schema path) in a way that's
testable without a database.

- **Basic:** logs rejected ids in the route.
- **Solid:** `sanitizeEvents` returns a reason per rejection (still pure), the route logs
  aggregated counts, and `sync-validation.test.ts` covers it. The response shape is unchanged.
- **Strong:** explains how this would detect the version-skew case (a newer client's event type
  rejected by an older server), proposes an alert threshold, and adds a test that an unknown
  `type` is reported distinctly from a malformed known type.

## 03: The timezone that bricked accounts · *change*

Fix the web/mobile asymmetry described in entry 03: make a failing `updateMe` best effort on web
the way it is on mobile, without weakening 401 handling.

- **Basic:** wraps the call in `try/catch`.
- **Solid:** a 401 still flows into refresh, other errors don't block the `/sync` loop, and the
  generation guard (`active()`) is still respected after the await.
- **Strong:** adds a warning log to `localDayKey`'s UTC fallback (without making the core package
  depend on a logger. How?), and writes down in the PR how you'd know whether either path fires in
  production.

## 04: The validator's false positive · *review*

Read `canSpell` and `validateExercise` in `packages/content/src/validate.ts` next to
`packages/core/src/grading.ts`. Find one way the validator and the player could still disagree.
Candidates: `accept` alternatives combined with flags, `ng`/`nang` folding, punctuation inside
chips.

- **Basic:** names a plausible disagreement.
- **Solid:** writes a failing (or proving-it's-fine) test in `validate.test.ts` for it.
- **Strong:** proposes replacing the parallel matcher with the real grader driven over chip
  permutations for small banks, estimates the build-time cost over 102,550 exercises, and says
  where you'd draw the line.

## 05: Refresh-token families · *design critique*

Argue *against* the 60-second grace window. Write the strongest case that it weakens security,
then answer it.

- **Basic:** "an attacker has 60 s where replay isn't detected."
- **Solid:** traces both orderings (attacker first, victim first) and shows detection is delayed,
  not lost. Identifies what's lost in the delay.
- **Strong:** proposes the metric that would tell you the window is wrong in either direction
  (revocations per day, 409 rate), and names the client-side change (entry 08) that would let the
  window shrink.

## 06: Why every test exists · *review*

Pick five tests in `docs/TESTING.md` that are **not** marked as regressions. For each, write the
bug it prevents in one sentence. Then find two statements in `docs/TESTING.md` that are no longer
true of the code.

- **Basic:** five sentences.
- **Solid:** the two stale statements found and corrected (in your branch).
- **Strong:** proposes one test for the UI-state bug class in entry 06 (the completion screen,
  `document.title`, or the virtualized marker) at the cheapest layer that would have caught it,
  and argues whether that justifies a component harness now.

## 07: XP farming in the reducer · *change*

Make a policy change non-retroactive. Suppose `PRACTICE_XP` drops from 5 to 3 from a given date.
Implement it so events before the date keep earning 5, without storing XP on the event.

- **Basic:** a date check in `reduceEvents`.
- **Solid:** the policy lives in `xp.ts` as a function of `occurredAt`; client and server stay in
  agreement; tests cover both sides of the boundary and the baseline overlay.
- **Strong:** discusses clock tampering (`occurredAt` is client time, clamped only to "not in the
  future"). Could a client backdate events to get the old rate? What bounds it?

## 08: Client concurrency · *review*

Draw the state machine of `syncNow` in `apps/web/src/lib/progress.tsx` (lock, refresh, tz update,
batch loop, generation checks). Then list every `await` and say what protects the code after it.

- **Basic:** diagram and list.
- **Solid:** finds the path taken when `navigator.locks` is undefined and states exactly what
  protects two tabs on that path.
- **Strong:** sketches extracting the web logic into a class shaped like `ProgressSyncWorker`,
  and lists which existing mobile worker tests would port directly.

## 09: `[].every()` · *change*

Write a small `decide(votes, { quorum })` function that returns `"accepted" | "rejected" |
"not_judged"`, and property tests for it.

- **Basic:** handles the empty array.
- **Solid:** quorum, a tie policy, and a test that "all judges died" can never be `"accepted"`.
- **Strong:** also finds every `.every(` in `packages/` and `apps/`, and classifies each one as
  "empty is deliberately true", "empty is guarded", or "empty is unconsidered". Report the third
  list.

## 10: Derived quests · *design critique*

The quest pool needs a new quest. Design a way to add it that doesn't change any past day's quests
or any learner's historical XP.

- **Basic:** append to `QUEST_POOL`, and notice the shuffle still changes.
- **Solid:** selection is versioned by date (pool v1 before D, v2 after), with a test that a fixed
  past day key keeps returning the same three ids.
- **Strong:** makes it impossible to forget: a test that snapshots `dailyQuests` for a set of
  historical days and fails if a pool edit changes them, with a comment explaining why the test
  exists.

## 11: Tier gating · *change + write-up*

Implement a gate on "the previous tier's first N lessons or all of it, whichever is smaller" in
`isTierUnlocked`, keeping every existing `tiers.test.ts` case green.

- **Basic:** the change and a test.
- **Solid:** N comes from `course.yaml` (a tier field), `validateTiers` checks it, and flat bundles
  are unaffected.
- **Strong:** a half-page note to the product owner: the options from the product report, what each
  commits to, why relaxing is safe (additive, derived, grandfathered), and the decision you need
  from them.

## 12: Vendored CVE forks · *review*

Audit `vendor/image-size`: confirm the claimed diff is the only diff against the upstream 1.2.1
tarball (download it, verify the integrity hash in the README, and diff).

- **Basic:** the diff matches the README.
- **Solid:** also makes the subprocess deadline in `image-size-security.test.ts` host-relative
  (e.g. measure an empty `node -e` first) so the suite is green on slow hosts and still catches a
  hang.
- **Strong:** writes the one-paragraph risk acceptance you'd have written *instead* of the fork
  for the build-time-only exposure, and says honestly which choice you'd make and why.

## 13: The generator's shape · *measurement*

Write a script that reports, for the compiled course, the number of distinct Tagalog word forms
introduced per tier and the median number of exercises per distinct sentence.

- **Basic:** the numbers.
- **Solid:** a "new words per 100 lessons" curve by tier, which shows where the course stops
  teaching and starts drilling.
- **Strong:** turns one of these numbers into a proposed build-time warning (not an error) and
  argues for its threshold.

## 14: Content splitting and the JS budget · *change*

Lower `JS_BUDGET_BYTES` to the smallest value that still leaves real headroom. Justify the number.
Then deliberately break it (re-import the index in a page) and confirm the build fails with a
useful message.

- **Basic:** a new number that passes.
- **Solid:** the number is justified from the current largest route plus stated headroom, and the
  failure message names the route.
- **Strong:** adds a second, gzip-based report (not a gate) and explains why uncompressed bytes
  are the right thing to *gate* on even though gzip is closer to what users download.

## 15: The wrong finding · *review practice*

Take the three most severe findings in `opusreport/ENGINEERING-REPORT.md` §7. For each, write the
single observation that would prove it false, then go and check it against the current tree.

- **Basic:** three falsifiers written.
- **Solid:** all three checked, with the result (still true / fixed / was wrong).
- **Strong:** a draft addition to `CLAUDE.md` about the branch layout and the second worktree:
  the smallest note that would have prevented the six-weeks mistake.

## 16: Mobile lazy `require` · *change*

Fix the mid-session deletion described in entry 16: a newer download must not remove the rows the
running loader reads.

- **Basic:** stop deleting the current version's rows during the save.
- **Solid:** writes go to the new version's keys only, old versions are pruned at the next launch
  after the new one is selected, and a test proves an in-flight `downloadedLoader` still reads its
  units after a save.
- **Strong:** also addresses the 15-second timeout on the bundle download and states which of the
  two you'd ship first, and why.

## 17: Adversarial review · *process design*

Design the review process for a PR that changes `reduceEvents`. Say who (or what) generates
findings, who verifies, with what mandate, what evidence is required, and how the result is
recorded.

- **Basic:** "two reviewers."
- **Solid:** roles with different incentives (refute, exploit, defend), a required reproducing test
  for any "exploit" finding, and a place where rejected findings are recorded.
- **Strong:** includes the metric you'd use to tell whether the process works, and explains how you
  would detect a partial failure of the process itself (a verifier that never ran).
