# 09: `[].every()` returned true, and unreviewed edits shipped

## Date / commit(s)

2026-08-14 · `517a4a4` "Course: 3x content (51 units, 1788 exercises) + reviewed corrections". The
full account is in `docs/OPUS-DOC.md` §0 and §3.2, committed in the same change.

## What happened

The August session tripled the course from 18 to 51 units using multi-agent workflows. For the 33
new units, reviewer agents proposed edits, and each edit was supposed to be judged by two
independent "linguist" agents. It was accepted only if both approved. The acceptance check was:

```js
// Illustrative — reconstructed from the description in docs/OPUS-DOC.md §3.2; the orchestration
// script itself is not in this repo.
const accepted = votes.every((v) => v.accept);
```

Mid-run, the account hit its monthly spend limit, and **192 of 253 agents failed**. For many
edits, both judges died, so `votes` was `[]`. `[].every(...)` is `true`. Mathematically that's
correct (a universal claim over an empty set is vacuously true), and for an approval gate it's a
disaster: edits with **zero** approvals were marked accepted. The run reported 105 edits
accepted and 5 rejected. The session record notes that the ratio *"is itself a signal that most
judging never happened"*, and states: *"I cannot tell you which of the 105 were genuinely
judged."*

The same session had already lost three background jobs silently when the process restarted.
They left no completion record and had to be recovered from workflow journals.

## The junior move

Either trust the result ("105 accepted, the pipeline said so") and ship, or, once the problem
is noticed, throw all 105 edits away and re-run when budget allows. The first ships unreviewed
language content under a "reviewed" label. The second discards good work, and the re-run may
never happen. As of the September review it still hasn't.

## The senior move

The session's handling is worth studying because it neither trusted nor discarded. It
**bounded the damage and labelled what was left**:

1. **Apply deterministically, not by model.** `scripts/apply-content-edits.mjs` does literal
   `current` → `proposed` replacement, requires `current` to appear *exactly once* in the file
   (ambiguous matches are skipped, not guessed), re-indents, and is idempotent. 101 of 105
   applied and 4 were skipped safely. Whatever else is wrong, *what changed* is auditable.
2. **Use the mechanical backstop.** Every applied edit had to survive `pnpm content:build` and
   its semantic validator (entry 04). That caught a real failure: one reviewer's `proposed`
   field contained prose instructions ("delete the line `accept: [...]`") instead of YAML, and
   the build broke immediately.
3. **Classify the risk instead of treating 105 edits as one blob.** 76 of them were in categories
   that can't make a correct learner wrong: `missing-accept` (40, which can only make grading more
   lenient), `factual-note` (27, prose in tips) and `grading-flag` (13, a defect class that had
   been hand-verified elsewhere). The 25 that *change answers* (`wrong-translation`,
   `grammar-error`, `unnatural-phrasing`, `bad-distractor`) are named as the unverified set.
4. **Say so, loudly, where a reviewer will look.** The section is headed **⚠ REVIEW** and the
   commit message repeats the caveat. The executive brief a month later still carries it: *"a
   code bug caused their silence to read as approval."*

The bug-level fix is just as important: **in an approval gate, absence of evidence is not
approval.** Require a quorum:

```js
// Illustrative — not from this repo
const approved = votes.length >= REQUIRED_JUDGES && votes.every((v) => v.accept);
```

and record "not judged" as a third state, separate from accepted and rejected.

**Vacuous truth isn't always wrong, so decide it explicitly every time.** The shipped code shows
both answers, each chosen on purpose:
- `allUnitsCompleted` in `packages/core/src/achievements.ts` guards against it: *"an empty unit
  can't gate completion, but the course must have real lessons"*, meaning `lessons.length > 0 &&
  lessons.every(...)`. The test "ignores empty units for unit completion" pins it.
- `isTierUnlocked` in `packages/core/src/tiers.ts` *accepts* it deliberately: *"an empty tier
  can't gate the next one"* returns `true`. Blocking learners behind a tier with no lessons would
  be the worse failure.

The rule isn't "never use `every` on something that might be empty". It's: know what empty means
in this context, and write that meaning down.

## Evidence

- `docs/OPUS-DOC.md`: §0 (orphaned jobs, spend limit), §3.2 (the `every` bug, the mitigation,
  and the list of what's unverified), §5 item 1.
- `scripts/apply-content-edits.mjs`: the header comment listing its safety rules.
- `packages/core/src/achievements.ts`: `allUnitsCompleted` and `anyUnitCompleted` (both reject empty courses and empty units).
- `packages/core/src/tiers.ts`: `isTierUnlocked` ("an empty tier can't gate the next one").
- `opusreport/ENGINEERING-REPORT.md` §7.9 and `opusreport/EXECUTIVE-BRIEF.md` §2: the caveat
  carried forward, and the note that the recommended re-review hasn't happened.

## What it cost / what would prove it wrong

**Cost.** About 25 answer-changing edits to a language course shipped without confirmed linguistic
review, and they're still in the course. A language app that marks correct Tagalog wrong, or
teaches a wrong gloss, is a brand risk the executive brief ranks above any software issue. The
mitigation cost a deterministic applier and a lot of honest writing. The un-mitigated version
would have cost the course's credibility.

**What would prove the mitigation wrong:**
- A fluent speaker reviewing those 25 edits and finding several wrong. That would show that
  "structurally valid and applied deterministically" wasn't enough, and that the right call was
  to hold answer-changing edits until judged.
- Any other pipeline in the repo that reports success from an empty result set. The orphaned
  jobs are the same pattern one level up: a job that dies without a completion record looks, to
  anything polling for failures, the same as one that never failed.

## Transferable principle

In any approval, voting or health-check logic, an empty set of votes must mean "not decided",
never "approved". Require a quorum and make "not judged" a distinct state. When a pipeline
partly fails, bound the damage: make the changes deterministic and auditable, run every
mechanical check you have, sort what's left by risk, and label the unverified remainder where
the next reader can't miss it.

## Interview angle

"During a content review run, a budget limit killed most of the judge agents, and our acceptance
check was `votes.every(v => v.accept)`, so edits with no votes at all passed as approved. We
couldn't re-run, so we applied the edits with a deterministic, unique-match script, ran the
content validator as a backstop (it caught one malformed edit), split the 105 edits by whether
they could make a correct learner wrong, and flagged the 25 risky ones in the docs as
unverified." Interviewers will ask what you'd do differently: quorum semantics, a third "not
judged" state, and a fail-closed default for approvals.
