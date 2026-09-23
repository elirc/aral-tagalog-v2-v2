# 11: Correct code, wrong threshold: tier gating after content growth

## Date / commit(s)

- 2026-08-20 · `22e4e1f`: difficulty tiers. `isLessonUnlocked` is scoped to a tier, and the next
  tier opens when every lesson of the previous one is done, or when the learner places into it
  with a `tier_started` event.
- 2026-09-07 · `442091b` "Expand all course tiers…": course version 8, 2,850 units. Also adds to
  `isTierUnlocked`: *"Course expansion must not revoke access a learner has already earned."*
- 2026-09-08 · `74e9a21` "Complete track placement flow": gives mobile a "Start this track" button.
- 2026-09-09 · `7c59cbd`: the engineering report §7.3 and product report §3 flag the threshold.

## What happened

When tiers shipped, the course had 114 units in four tiers (Foundations 36, Everyday 34,
Conversational 32, Mastery 12). The gate was `prevLessons.every((id) => done.has(id))`: finish
Foundations to open Everyday. At that size, that's a reasonable ladder.

Eighteen days later, the generator grew the course 25-fold. Re-counted from the YAML for this
journal, Foundations is now 900 units and **3,597 lessons**. The gate is unchanged. The product
report puts it plainly: *"At one lesson a day, Foundations alone is a decade."* Nobody will ever
open the second tier by playing. Placement, designed as a shortcut for learners who already know
some Tagalog, has become the only way in. The report's summary: *"the current setting is the one
that ships by accident."*

Look at what `442091b` did notice. Adding lessons to Foundations would have made the `every`
false again for learners who had *already* earned Everyday, re-locking a tier they were playing.
So it added a grandfather rule: if you've completed any lesson in a tier, it stays open. The test
is "preserves earned tier access when earlier tiers gain lessons". That's the same root cause
(a threshold that scales with content size) noticed from one side only. The revocation case was
handled. The reachability case wasn't.

## The junior move

Nothing, because there's no bug. `tiers.test.ts` is green, every branch is covered, and the
function does exactly what its doc comment says. If someone reports it, the junior answer is
"that's by design, use placement."

Or, pushed to change it, edit the constant: gate on 80% of the previous tier. That's still
proportional to content size. At 3,597 lessons, 80% is 2,878, which is still years away.

## The senior move

Separate **mechanism** from **parameter**, and notice that growth invalidated the parameter.
The mechanism (tier-scoped unlocking, placement, fail-closed on unknown tiers, degrading to flat
order when a bundle has no tiers) is sound and well tested. The parameter (all of the previous
tier) was a product decision made against a 36-unit tier, and a 25× change in content size
silently changed what it means.

The fix belongs where the parameter can be stated in *learner* terms, not content terms:
- **Gate on a designated unit** (a checkpoint at the end of a launch slice), which the course
  author controls and the compiler can check; or
- **Gate on a bounded amount of work**, for example "N lessons or the whole tier, whichever is
  smaller", so that growth can't push the gate out of reach.

Then make the invariant mechanical. The compiler already enforces tier contiguity in
`validateTiers`. It could equally refuse a course where the lessons needed to earn the next tier
exceed some limit. That turns "someone should re-check the thresholds when content grows" into a
build failure.

Before changing it, check what the change commits the project to:
- **Relaxing a gate is additive.** Learners gain access and nobody loses it. The grandfather rule
  already guarantees that tightening later wouldn't re-lock anyone who has started a tier.
- **Unlock state is derived** (entry 01), so a new rule applies to every learner on their next
  fold, with no migration.
- It's a **product** decision first. The product report offers two routes: ship a smaller launch
  course and keep the rest as optional practice, or re-tune track unlocking. An engineer should
  bring the numbers and the options, not quietly pick one.

## Evidence

- `packages/core/src/tiers.ts`: `isTierUnlocked` (first tier open, unknown tier locked, placement,
  the grandfather check, `prevLessons.every(...)`), `tierStatuses`, `suggestedTier`.
- `packages/core/src/tiers.test.ts`: "preserves earned tier access when earlier tiers gain
  lessons", plus the placement and flat-bundle cases.
- `packages/content/src/validate.ts`: `validateTiers` (contiguity, declared tiers).
- `packages/content/course/en-tl/course.yaml`: the four `tiers`, `version: 8`.
- `packages/content/generator/README.md`: the unit quotas (900 / 850 / 800 / 300).
- `opusreport/ENGINEERING-REPORT.md` §7.3; `opusreport/PRODUCT-REPORT.md` §3.
- `git show 442091b -- packages/core/src/tiers.ts`.

## What it cost / what would prove it wrong

**Cost so far.** A design goal (tracks you graduate through) has quietly become a different product
(tracks you pick). Placement copy written for experienced learners is now in front of every
learner. None of this shows up in a test, which is the point of the entry.

**What would prove the senior reading wrong:**
- A deliberate product decision that tracks *are* meant to be picked, not earned. Then the gate
  is dead code dressed as a feature, and the honest fix is to delete it and label tracks as
  choices, not to tune it.
- A launch plan that ships only a small slice of each tier (the product report's first option).
  Then Foundations in the *shipped* course might be a few hundred lessons and the current gate
  becomes reasonable again. That's a good reason to decide the launch size before touching the
  code.

## Transferable principle

When the data a rule operates on grows by an order of magnitude, re-derive every threshold that
was set against the old size, even when all the tests pass. Tests check that the mechanism works.
They don't check that a parameter still means what it meant. Where you can, state thresholds in
user terms and let the build enforce them.

## Interview angle

"Our tier-unlock logic was correct and fully tested, and it had become unreachable: the content
grew 25× and 'finish every lesson of the previous tier' went from 36 units to 3,597 lessons. We'd
even caught half of it, because we added a rule so growth couldn't re-lock tiers people had
earned, but not the reachability half. The fix is a product decision first, then a threshold in
learner terms, then a compiler check so growth can't silently break it again." That shows you
can tell a bug from a stale decision, which is what "senior" usually means in practice.
