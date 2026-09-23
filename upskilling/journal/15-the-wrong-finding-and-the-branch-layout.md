# 15: The review that was wrong, and correcting it in public

## Date / commit(s)

2026-09-09 · `7c59cbd` "Add project review reports for PM, engineering and executive audiences"
and `f89c6e3` (the web-platform stories). The *same documents* were also committed as `94ffcff`
and `fa4fad5` on `content/tiers-quests-double-content`, a branch that is two commits ahead of its
remote and was never pushed with them. `main` is still `517a4a4`.

## What happened

On 9 September a full review of the repository was written for three audiences. A draft of it
contained a headline finding, *critical*: **roughly six weeks of work was uncommitted and at
risk.** The reasoning looked solid. At the repo root, `git status` showed 63 modified and 2,790
untracked files, including the Docker/CI setup, the Vercel path, the mobile sync worker, and
most of the 2,850-unit course.

It was wrong. The engineering report's §7.1 explains how, in the first person:

> *"An earlier draft of this report called this finding 'the working tree is not committed
> (critical)'. That was wrong. I read `git status` on the checked-out branch and did not check the
> others. The work is committed and pushed."*

What was actually going on: the root checkout was on `content/tiers-quests-double-content`
(`caa18dc`, course v6, 114 units). The work lived on `release/small-production-20260907`
(`90873c3`, course v8, 2,850 units), pushed to `origin` and checked out in a *second worktree*
at `.tools/release-worktree`, a gitignored path, so easy to miss. The files at the root were
byte-identical to the release branch. The reviewer confirmed it by comparing all 3,178 tracked
paths with `git hash-object`, and zero differed. `git status` was reporting, accurately, the
difference between the files and a branch those files didn't come from.

The correction was made **in place and marked**, not quietly deleted. `opusreport/README.md`
states it before any finding. The executive brief's §4 opens with *"That was wrong, and the correction
matters: nothing is at risk."* The engineering report retitles the finding, opens it with a
**Correction.** paragraph, and explains the error. The severity dropped from critical to medium,
and the finding was reframed around the real problem: a branch layout that fools anyone who runs the obvious command.

## The junior move

Two, at different moments:

1. **When reviewing:** trust the first command that gives a dramatic answer. `git status` is the
   canonical tool, and "six weeks of uncommitted work" is exactly the kind of finding a review
   exists to catch. Escalate it.
2. **When corrected:** quietly fix the text. Delete the wrong paragraph, write the right one, and
   hope nobody read the draft. It's embarrassing, and the new version is correct, so why leave
   the old one visible?

## The senior move

**Before raising an alarm, try to disprove it.** The cheap checks were all available: `git branch
-av` (which branches exist and where they point), `git worktree list` (which checkouts exist),
and comparing file hashes against a candidate branch. A finding that says "critical, act now" is
exactly the one that deserves a disproof attempt first, because it will change what people do. A
good habit for any review: for each severe finding, write down the one observation that would
make it false, then go and look for it.

**Correct in public, in the same place, with the reasoning.** The marked correction does three
things a silent edit can't:
- It tells people who already read or acted on the draft that they need to update.
- It teaches the failure mode (`git status` answers relative to *one* branch), which is more
  useful than the finding ever was.
- It makes the rest of the review *more* credible. A reviewer who shows their errors is one whose
  unmarked claims you can trust.

**Turn the error into the real finding.** The mistake was diagnostic. If a careful reviewer was
fooled, the next contributor will be too, and a `git clean` or `git checkout` at the root would
have *actually* destroyed files that only looked untracked. Hence the recommendation: *"Pick a
trunk, merge the release branch toward it, and either remove the extra worktree or note it in
`CLAUDE.md`."*

## Evidence

- `opusreport/README.md` ("Which code was reviewed"), `opusreport/ENGINEERING-REPORT.md` §7.1,
  `opusreport/EXECUTIVE-BRIEF.md` §4.
- `git branch -av`: `main` at `517a4a4`; `content/tiers-quests-double-content` at `fa4fad5`
  (*ahead 2*); `release/small-production-20260907` at `90873c3`; `improve/round-2` at `7db8d63`.
- `git worktree list`: the second checkout at `.tools/release-worktree`.
- `git diff 94ffcff 7c59cbd -- opusreport`: empty. The same reports exist as two unrelated
  commits on two branches, which is the confusion itself, made visible.

## What it cost / what would prove it wrong

**Cost of the error.** A draft that told a non-technical reader their project was at risk. If it
had gone out uncorrected, the likely response ("commit everything now") would have been done on
the wrong branch.

**The corrections aren't uniform, and that's worth saying.** The README says the claim *"has been
corrected in all four documents; the corrections are marked in place."* The executive brief and
engineering report carry explicit correction notes. The product report was corrected (its header
and §8 describe the branches accurately), but it has no note saying an earlier draft differed. A
reader of the product report alone wouldn't know there had been an error. That's a small gap, but
"marked in place" is a promise, and it should be kept everywhere or not made.

**The same failure mode appears elsewhere in the same review.** Entry 08 shows the WEB-22 story
describing web tabs as uncoordinated and citing the August session record, when the Web Locks
call had been in `progress.tsx` since `f33a670`. Same shape: a claim about the code taken from
something *about* the code (a status command, a document) without checking the code itself.

**What the repo still hasn't done (2026-09-23).** No trunk has been picked. `main` is at 51 units.
The working branches descend from the release branch, so the root checkout no longer shows the
misleading `git status`, but anyone reading `main` on GitHub sees a fraction of the product.
`CLAUDE.md` mentions neither the worktree nor the branch layout.

**What would prove the senior reading wrong:** nothing much here. This entry is about habits.
The honest counterpoint is cost: disproving every severe finding takes time, and some reviews are
read before they're finished. The answer is to label unverified severe findings as unverified,
not to skip the check.

## Transferable principle

Try to disprove your most alarming finding before you raise it, and check the thing itself, not a
tool's or a document's summary of it. When you're wrong, correct it where the error was, visibly,
with the reason. It costs a little pride and buys trust for everything else you wrote.

## Interview angle

"A review I contributed to flagged six weeks of uncommitted work as critical. It was wrong: `git
status` was answering relative to a branch the files didn't come from, and the work was pushed on
another branch in a second worktree. We corrected it in place with the reasoning, downgraded it,
and reframed it as the real problem, a branch layout that would fool the next person into a
destructive `git clean`." It's a strong answer to "tell me about a time you were wrong", because
the correction produced a better finding than the original.
