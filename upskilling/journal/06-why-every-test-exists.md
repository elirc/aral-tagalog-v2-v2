# 06: Why every test exists, and the harness that wasn't built

## Date / commit(s)

- 2026-07-22 · `a1ec06c`: adds `docs/TESTING.md`, *"what each of the 141 tests guards and why it
  exists"*.
- 2026-07-22 · `15ed5f0`: extracts `sanitizeEvents` from the `/sync` route *so that a test suite
  could exist*.
- Background: `docs/adr-reverse-engineered.md` ADR-010 (added 2026-07-17 in `d68b752`), which
  found the July test strategy "under strain".

## What happened

In July the repo had 57 tests, all in `packages/core`, and none in the API or either app. An
audit that month found, in ADR-010's words, that *"the severity map is almost a photographic
negative of the coverage map"*: every high-severity defect lived in untested layers (the sync
route, the web outbox, auth refresh), while the tested core produced only medium ones.

Two responses followed within days, and together they set the testing culture the repo still has.

**First, make the untested layers testable without a harness.** The `/sync` validation logic was
tangled into a Fastify handler that talked to Postgres. `15ed5f0` pulled it out into
`sanitizeEvents(raw, catalog, now)`: a pure function with no HTTP and no database, and an
injected clock. The commit message puts it plainly: *"/sync validation extracted to sanitizeEvents
(pure, 16 tests)"*. `docs/TESTING.md` says it more directly: *"`sanitizeEvents` was extracted from
the `/sync` route so this suite could exist."*

**Second, write down why each test exists.** `docs/TESTING.md` is a table per suite with a
"What / why" column. The why is usually a bug: *"Regression for a real bug: the fallback chains
read `.length`/`.count` without optional chaining and threw on a truncated/hand-edited
localStorage baseline."* Some tests encode a policy as an executable assertion. `xp.test.ts` has
"keeps practice xp below any authored first-time award", which the doc describes as *"the
anti-farming premise as an executable assertion: if someone 'tunes' practice XP above first-time
XP, this fails and forces a deliberate decision."*

It also records one decision *not* to test: *"React components (web/mobile): intentionally thin;
their logic lives in core. The cost of a component-test harness currently outweighs what it would
catch beyond `typecheck` + `next build`."*

## The junior move

When the audit says "your API is untested", install `supertest` and a test container, and write
route-level tests that post JSON and check responses. When coverage looks thin on the UI, add
React Testing Library and snapshot every component. Measure success by the coverage percentage.

It's not wrong, but it's the expensive way to get the confidence, and it tends to produce tests
nobody can explain six months later. That's a problem, because a test nobody can explain is a
test somebody will delete the first time it fails for a reason they don't understand.

## The senior move

**Change the code's shape so the valuable logic is cheap to test, then test that.** The
anti-cheat rules in `/sync` were the part worth testing: XP clamping, combo bounds, timestamp
limits, id echo caps. Extracting them as a pure function turned what would have been slow,
flaky database tests into sub-millisecond ones that can sweep edge values (`1.5`, `NaN`,
`MAX_SAFE_INTEGER + 2`) cheaply. The database-touching flows were left to the smoke script, and
later to `auth.integration.test.ts` against a real Postgres, which is the one place that needed a
real database.

**Document intent, not just behaviour.** A test that says `expect(x).toBe(5)` tells a future
maintainer nothing about whether 5 still matters. The "why" column turns each test from an
arbitrary assertion into a documented decision. The engineering report's advice to the next
engineer follows directly: *"read the comment before simplifying — the unusual-looking code in
this repo is mostly closed bugs."*

**Make the decision not to test explicit, with its reasoning.** "No component harness" is a
defensible call when component logic is thin and lives in core. Writing it down, with *currently*
in the sentence, makes it a decision that can be revisited rather than an accident.

## Evidence

- `docs/TESTING.md`: every table, and the section "What is deliberately not unit-tested".
- `apps/api/src/sync-validation.ts`: `sanitizeEvents` (pure, clock injected as `now`).
- `apps/api/src/sync-validation.test.ts`, `apps/api/src/auth.integration.test.ts` (runs only with
  `TEST_DATABASE_URL`, and is skipped otherwise).
- `packages/core/src/xp.test.ts`: "keeps practice xp below any authored first-time award".
- `packages/core/src/events.test.ts`: "survives a corrupt baseline missing completedLessonIds and
  streak entirely".
- `docs/adr-reverse-engineered.md`: ADR-010.

## What it cost / what would prove it wrong

**The component-harness decision has a visible bill.** Several shipped bugs lived exactly where no
test looks:
- `9c13159`: the completion screen derived `practice` live from `completedLessonIds`, so finishing
  a lesson rewrote the summary already on screen as "practice". It was fixed by freezing the flag
  in a ref.
- `9c13159`: the mobile "next lesson" marker used a flag mutated inside `.map()`, which breaks
  under `FlatList` virtualization because `renderItem` isn't called in order.
- `7db8d63`: `Header` overwrote `document.title` in a `useEffect` on every navigation, clobbering
  the per-route titles added earlier the same day in `6b9fde6`.

None of these involve game rules, and all of them are UI-state bugs a component or browser test
could catch. The opus review's WEB-23 story (end-to-end browser tests in CI) is the obvious next
step. If UI-layer regressions keep turning up at this rate, the "currently outweighs" in
`TESTING.md` has expired.

**A red suite is a broken alarm.** Five mobile image-parser cases fail on the owner's Windows host
because an empty Node process takes 9.5 s to start there and the subprocess deadline is 2 s
(`docs/PERFORMANCE.md`). The parser is fine, but a suite that is always red can't tell you when it
stops being fine. That's the same argument as the "why" column: an assertion that always fails is
as uninformative as one nobody understands.

**The "why" document drifts too.** `docs/TESTING.md` still says the API *"has no test database"*
in one section and describes the database integration suite in another. It also says `pnpm
content:build` *"runs `validateCourse` over all 18 units"* (there are 2,850). Documentation about
tests needs the same review as the tests.

## Transferable principle

Test coverage comes from the shape of the code before it comes from tooling: extract the logic
you care about into pure functions and test those hard. For every test, write down which bug or
decision it protects. When you choose not to test a layer, say so, say why, and say what would
change your mind.

## Interview angle

"When an audit showed our severe bugs were all in untested layers, we didn't reach for a harness
first. We extracted the anti-cheat rules from the sync route into a pure function and tested it
exhaustively, then covered the database flows with a smoke suite and a small integration suite.
We also documented why every test exists, so a test that fails later can be understood rather than
deleted." Be ready for "what did you *not* test, and did it bite you?" The honest answer is yes:
three UI-state bugs, listed above.
