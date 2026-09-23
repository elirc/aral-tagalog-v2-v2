# 00: How to read this journal

## What an entry is

Each entry is one moment in Aral's history where the obvious move and the right move came apart.
Some are bugs that shipped. Some are designs that worked. Some are reviews that got it wrong. The
entries run in the order the repository lived them, from the initial build on 2026-07-09 to the
review round running on `improve/round-2` in late September 2026. Later entries assume you've
read earlier ones, because the same few ideas keep coming back: derive state instead of storing
it, validate at the boundary, fail closed on permission and open on availability, and write down
what wasn't verified.

## The eight sections, and what each one is for

| Section | What it gives you | Read it for |
|---|---|---|
| **Date / commit(s)** | Real shas from `git log`. | `git show <sha>` it. The diff is the primary source; the entry is commentary. |
| **What happened** | The decision or bug, plainly. | Facts only. If you disagree with the rest, you should still agree with this part. |
| **The junior move** | What a capable junior would plausibly have done, and why it looks fine. | Honesty. The junior move is never stupid. If it looks stupid, you've missed why it's tempting. |
| **The senior move** | What was done (or should have been), the reasoning, the trade-offs, and what it commits the project to. | The commitment. Every good decision also takes options away. |
| **Evidence** | File paths and symbol names that exist in the tree today. | Go and read them. Search for the symbol; don't trust line numbers. |
| **What it cost / what would prove it wrong** | The bill, and the observation that would show the decision was a mistake. | This is where seniority shows. If you can't name a falsifier, you're holding a belief, not a decision. |
| **Transferable principle** | One or two sentences. | Something you can take to a codebase that has nothing to do with Tagalog. |
| **Interview angle** | How to tell it in an interview. | Practise it aloud. The structure is usually *situation, tempting fix, actual fix, the number, what I'd watch.* |

## How to get the most out of it

1. **Read "What happened," then stop.** Write down what you would have done before reading the
   junior move. If yours matches the junior move, good. That's the point. Now find the gap.
2. **Open the Evidence.** Every entry names files and symbols. Read the comment above the code;
   in this repo, strange-looking code usually has a comment saying which bug it closes.
3. **Argue with the senior move.** Several entries end with the repo *still* being wrong about
   something, or with a trade-off that could reasonably go the other way. The falsifier section
   tells you what evidence would flip it.
4. **Do the exercise** in [`../exercises/README.md`](../exercises/README.md) for that entry. Grade
   yourself with the criteria given. "Solid" is mid-level; "Strong" is senior.

## Useful commands (all read-only)

```sh
git log --format='%h %ad %s' --date=short       # the whole history: 35 commits on this branch
git show <sha> --stat                            # what a commit touched
git show <sha> -- path/to/file                   # one file's change in that commit
git log -S"someSymbol" --format='%h %s' -- path  # which commit introduced/removed a string
git branch -av                                   # the branch layout entry 15 is about
pnpm --filter @aral/core test                    # the reducer, quests, tiers, streak suites
```

## Where the repo is today (2026-09-23)

- Working branch `improve/round-2` @ `7db8d63`, descended from
  `release/small-production-20260907` @ `90873c3`.
- `main` is still at `517a4a4` (51 units, course version 4). The release line holds course
  version 8: 2,850 units, 11,397 lessons, 102,550 exercises, 1,231 vocabulary entries
  (re-counted from the YAML for this journal).
- A second worktree at `.tools/release-worktree` has the release branch checked out.
- Two copies of the Opus review reports exist: `94ffcff`/`fa4fad5` on
  `content/tiers-quests-double-content`, and `7c59cbd`/`f89c6e3` on the release line. Entry 15
  explains why that matters.

## A note on the authorship of this codebase

Most commits carry a `Co-Authored-By: Claude …` trailer. The repo was built by one owner working
with AI models, and several documents (`docs/OPUS-DOC.md`, `opusreport/`) are the models' own
session records and reviews. The journal doesn't treat that as a novelty. It treats those
documents the way it would treat any engineer's design notes: as evidence, sometimes right,
sometimes wrong, and most useful where they say which.
