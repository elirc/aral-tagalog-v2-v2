# 17: Adversarial two-model review as a process

## Date / commit(s)

- 2026-08-14 · `d1f8cf2`: *"Findings from an 8-lens review, each confirmed by 2-of-3 adversarial
  verifiers before being acted on (6 of 22 were rejected and left alone)."*
- 2026-08-14 · `517a4a4`: content review with two judges per edit (entry 09).
- 2026-09-09 · `7c59cbd`: a single-author review with a wrong headline finding (entry 15).
- 2026-09-23 · `improve/round-2` (in progress): one model plans and attacks, another implements.
  The lane plans are in `opusreport/round2/plan-web.md` and `plan-mobile.md`, uncommitted at the
  time of writing. **This entry describes the process. Its results aren't in yet.**

## What happened

Across this repo's history, reviews were run as *processes with separated roles*, not as one
reader forming opinions. It's worth studying as engineering practice, whether the reviewers are
people or models.

**August (`d1f8cf2`).** Eight parallel "lenses" reviewed the app and produced 40 findings. The
22 rated medium or high each went to **three independent skeptics with different jobs**: a
*professional skeptic* told to refute it, an *exploit author* who had to produce a concrete
trigger, and a *maintainer* judging whether it was really wrong or a deliberate trade-off. A
finding was acted on only with 2 of 3 votes. 16 were confirmed and 6 rejected, and the rejected
ones were **written down with reasons** in `docs/OPUS-DOC.md` §1.9, *"so nobody re-litigates
them."* The XP-farming exploit (entry 07), the refresh regression (entry 05) and the timestamp
poison-pill (entry 02) all came through that filter.

**September (`7c59cbd`).** A single reviewer, no adversarial pass on its own findings, and a
wrong critical finding in the draft (entry 15). It was corrected before the reports were
committed, but nothing in the process was built to catch it: no verifier had the job of refuting it.

**Round 2 (now).** The work is split by lane (web, mobile) and by role. A planning model reviews
read-only, attacks the current code, and writes a plan. A different model implements it. The plan
documents show the shape:
- Findings ranked with **severity and confidence as separate columns**. *"Confidence is how sure
  I am the evidence proves the failure, not how important it is."*
- Every finding carries **evidence** (file, symbol, line at a named commit) and a **failure
  scenario**: what a real user sees.
- A section of **"considered and rejected"** items, with the evidence for rejection. For example,
  web's "double completion" was checked and not found.
- **"Corrections to the earlier reports, so the engineer does not chase ghosts."** The mobile plan
  opens by noting that the engineering report's §7.2 and §7.5 are already fixed on this branch.
- Implementation items with constraints ("no new dependencies", "`/sync` remains the only write
  path"), acceptance criteria, named tests, device checks, and a rollback line.

## The junior move

Ask for "a code review", get a list of 40 things, and fix them top to bottom. Each finding sounds
plausible, and fixing it feels productive. Or the opposite: after being burned by one wrong
finding, stop trusting reviews and go back to intuition.

## The senior move

Treat a review as a **pipeline that produces claims**, and design it so that wrong claims die
cheaply and before anyone acts on them:

1. **Separate generating claims from verifying them.** The person (or model) who found a problem
   is the worst-placed to judge it. Give verification to someone with a *different incentive*:
   refute it, exploit it, or defend the current design.
2. **Demand a concrete trigger.** "An attacker could…" isn't a finding until someone writes the
   request that does it. The exploit-author role enforces that.
3. **Record rejections.** A finding rejected with reasons is knowledge. A finding silently dropped
   comes back next quarter.
4. **Separate severity from confidence.** A *critical, low-confidence* finding needs verification
   before escalation. Entry 15's six-weeks claim is the example of what happens without it.
5. **Separate planning from implementing.** The planner can be adversarial toward the code without
   being attached to a fix. The implementer can push back on the plan with evidence from actually
   changing the code. Disagreement between them is signal, not friction.
6. **Check claims against the code, not against documents.** The round-2 mobile plan opens by correcting
   the September reports against the tree. Entry 08 shows why: a September story cited an August
   document for a gap the code had already closed.
7. **Handle process failure explicitly.** Entry 09's `[].every()` was a *review process* bug. Any
   pipeline with many agents or many people needs quorum rules, "not judged" as a state, and a
   check for jobs that died without reporting.

## Evidence

- `docs/OPUS-DOC.md` §1 (the 8-lens / 3-skeptic structure), §1.9 (rejected findings table),
  §0 (orphaned jobs, spend limit).
- `git show d1f8cf2`: the commit message's summary of the process.
- `opusreport/ENGINEERING-REPORT.md` §7.1: the uncorrected-draft failure and its correction.
- `opusreport/round2/plan-web.md`: the severity/confidence definitions, §3 "Considered and
  rejected", per-item "Risk / rollback" lines. `opusreport/round2/plan-mobile.md`: "Corrections to
  the earlier reports", "Rejected as speculative", and the constraints block. (Uncommitted at the
  time of writing. Paths may move when the round lands.)

## What it cost / what would prove it wrong

**Cost.**
- **Money and fragility.** The August content review hit a spend limit mid-run and lost 192 of
  253 agents. Multi-agent processes have more ways to partly fail than one reviewer does, and
  partial failure is the dangerous kind (entry 09).
- **Correlated blind spots.** Two models trained on similar data can agree on the same wrong thing.
  Role separation reduces this but doesn't remove it. The only real cure is some independent
  ground truth: running the code, a test that reproduces the issue, a device, a fluent speaker.
- **Staleness.** Plans cite line numbers "at this commit". The moment implementation starts,
  every one of them drifts, and implementers must re-anchor on symbols (this journal's own rule).
- **Triage load.** Ranked tables of 20-odd findings per lane are a lot to act on. The rejection
  sections are what keep that manageable.

**What would prove the process wrong (the numbers to collect as round 2 lands):**
- The share of *confirmed* findings that the implementer finds to be wrong once they touch the
  code. If it's high, verification is too weak.
- Defects found after the round in areas the round reviewed. If they cluster, the lenses missed
  a category.
- The share of *rejected* findings that later turn out to be real. If it's non-trivial, the
  skeptics are too strong, and real bugs are being filtered out.

## Transferable principle

A review is a claim-generating process, so design it like one: separate the people who make
claims from the people who test them, give testers different incentives, require evidence you
can run, record what you rejected and why, and rate confidence separately from severity. Then
measure the process by how its claims held up, not by how many it produced.

## Interview angle

"On one project we ran reviews as a pipeline. Parallel reviewers generated findings, and each
serious finding had to survive three verifiers with different jobs (refute it, exploit it, or
defend the design) before we acted. We recorded rejected findings so they wouldn't come back.
Later, a review without that adversarial step produced a confidently wrong critical finding,
which convinced me the verification step is the valuable part." If asked how you'd evaluate such
a process: the rate at which confirmed findings hold up on implementation, and how many rejected
findings turn out to be real later.
