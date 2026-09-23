# Upskilling journal: junior to senior, one real decision at a time

This folder is a **journal**, not a course. Each entry takes one thing that actually happened in
this repository (a design decision, a shipped bug, a refactor, a review that got something
wrong) and replays it at the point where a capable junior engineer and a senior engineer would
have split. Everything cited is real: commit shas come from `git log`, file paths were checked
against the tree on 2026-09-23 (branch `improve/round-2` @ `7db8d63`), and symbols are named
instead of line numbers because lines drift.

It sits next to the **curriculum** in [`docs/upskill/`](../docs/upskill/README.md), written in July
2026. The two do different jobs:

| | `docs/upskill/` (curriculum) | `upskilling/` (this journal) |
|---|---|---|
| Organised by | Topic (cartography, stack, architecture, quality…) | Time: the repo's history, commit by commit |
| Teaches | How the system works and which patterns it uses | How a decision gets made, what it cost, and how you'd know it was wrong |
| Anchors | File and line links as of 2026-07-09 (the line numbers are now stale) | Commit shas and symbol names as of 2026-09-23 |
| Best for | Getting productive in the codebase | Building judgment you can take to any codebase |

Use the curriculum to learn *what* `reduceEvents` does. Use the journal to learn why the
XP-farming fix went into it rather than into the API, and what that choice committed the
project to.

## Layout

```
upskilling/
  README.md                          this file
  journal/
    00-how-to-read-this-journal.md   the entry format and how to get value from it
    01-…17-…                         seventeen entries, in the order the repo lived them
  rubric/senior-judgment-rubric.md   the questions a senior keeps asking, each tied to entries
  exercises/README.md                one exercise per entry, with self-grading criteria
```

## The entries

| # | Date | Entry | Commit(s) |
|---|---|---|---|
| 01 | 2026-07-09 | [Progress as an event log, not a row](journal/01-event-sourced-progress-as-the-spine.md) | `bffcb13` |
| 02 | 2026-07-17 | [One bad event must not block a batch: `/sync` and poison messages](journal/02-sync-poison-messages.md) | `bffcb13`, `d68b752`, `d1f8cf2` |
| 03 | 2026-07-22 | [The timezone string that bricked accounts](journal/03-the-timezone-that-bricked-accounts.md) | `89b1d26`, `15ed5f0` |
| 04 | 2026-07-22 | [A validator's first false positive](journal/04-unwinnable-exercises-and-a-false-positive.md) | `89b1d26` |
| 05 | 2026-07-22 | [Refresh-token families and the two-tab logout](journal/05-refresh-token-families-and-the-two-tab-logout.md) | `15ed5f0`, `d1f8cf2`, `f33a670` |
| 06 | 2026-07-22 | [Why every test exists, and the harness that wasn't built](journal/06-why-every-test-exists.md) | `a1ec06c`, `15ed5f0` |
| 07 | 2026-08-14 | [Closing an XP exploit in the reducer, not the API](journal/07-closing-the-xp-farming-exploit-in-the-reducer.md) | `89b1d26`, `d1f8cf2` |
| 08 | 2026-08-14 | [Client concurrency: single-flight, one writer, generation fences](journal/08-client-concurrency-single-writer.md) | `9c13159`, `f33a670` |
| 09 | 2026-08-14 | [`[].every()` returned true, and unreviewed edits shipped](journal/09-vacuous-truth-in-the-review-pipeline.md) | `517a4a4` |
| 10 | 2026-08-20 | [Quests and combo XP: derived, not claimed](journal/10-derived-not-stored-quests.md) | `22e4e1f`, `3b6d2e4` |
| 11 | 2026-08-20 | [Correct code, wrong threshold: tier gating after content growth](journal/11-tier-gating-invalidated-by-growth.md) | `22e4e1f`, `442091b` |
| 12 | 2026-09-07 | [Patching transitive CVEs with vendored forks](journal/12-vendored-cve-forks-with-provenance.md) | `f33a670` |
| 13 | 2026-09-07 | [102,550 exercises from 1,231 words: the generator's shape problem](journal/13-the-generator-and-the-shape-problem.md) | `f33a670`, `442091b`, `3b075d9` |
| 14 | 2026-09-08 | [From "measured, no split needed" to a 640 KB build budget](journal/14-content-splitting-and-the-js-budget.md) | `90873c3`, `6da79a1` |
| 15 | 2026-09-09 | [The review that was wrong, and correcting it in public](journal/15-the-wrong-finding-and-the-branch-layout.md) | `7c59cbd`, `94ffcff` |
| 16 | 2026-09-11 | [Mobile's 27 MB module, lazy `require` maps, and what Hermes does](journal/16-mobile-bundle-and-lazy-require.md) | `4bab7fe`, `3f4192e` |
| 17 | 2026-09-23 | [Adversarial two-model review as a process](journal/17-adversarial-two-model-review.md) | `d1f8cf2`, `7c59cbd`, `improve/round-2` |

## The junior-to-senior ladder

The same four rungs run through every entry. Place yourself honestly; most people are on
different rungs for different kinds of problem.

1. **Makes it work.** Fixes the symptom in front of them. Tests that the happy path passes.
   *Tell:* "It works on my machine" is the definition of done.
2. **Makes it right.** Finds the root cause, fixes it where it lives, adds a regression test.
   *Tell:* can explain why the bug happened, not only what changed.
3. **Makes it hold.** Asks what else shares the cause, what the fix commits the project to, and
   what happens under retries, concurrency, bad input, growth and partial failure. Writes down
   what was *not* verified. *Tell:* the PR description has a "not verified" section and it is
   not empty.
4. **Makes it someone else's easy decision.** Turns judgment into mechanisms other people
   inherit without reading the history: an executable budget instead of a note, a comment that
   says which bug a strange line prevents, a validator that refuses bad content, a correction
   left visible. *Tell:* the next person can't easily repeat the mistake, even if they never
   heard of it.

Entries label their "junior move" at rung 1–2 and their "senior move" at rung 3–4. The
[rubric](rubric/senior-judgment-rubric.md) turns the rungs into questions you can ask in any
review.

## How to use it

- **Alone, one entry a sitting.** Read the entry, open every file in its Evidence section, and
  run `git show <sha>` for its commits. Then do the matching exercise in
  [`exercises/`](exercises/README.md) *before* re-reading the senior move.
- **With a mentor.** Read the entry's "junior move" aloud and argue for it. The mentor argues the
  senior move. Then both find what the repo still gets wrong. Every entry has something.
- **Before an interview.** Each entry ends with an interview angle. Pick three that match the
  role and practise telling them in two minutes each, with a number in each one.

## Ground rules this journal follows

- Every claim about the repo was checked against the code or `git` on 2026-09-23. Where the
  repo's authors were wrong, the entry says so plainly and shows the correction.
- Code invented for illustration is marked `// Illustrative — not from this repo`.
- Numbers quoted from the repo's own documents (`docs/PERFORMANCE.md`, `opusreport/`) name
  their source. Numbers re-measured for this journal say so.
