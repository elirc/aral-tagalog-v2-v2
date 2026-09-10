# Opus review — 9 September 2026

A full review of the Aral repository, written three ways for three audiences. All three describe
the same state of the same code; they differ in what they assume you already know and what
decision they're trying to help you make.

| Report | For | Answers |
|---|---|---|
| [EXECUTIVE-BRIEF.md](EXECUTIVE-BRIEF.md) | CEO / exec staff | Is this launchable, what stands in the way, what does it cost? |
| [PRODUCT-REPORT.md](PRODUCT-REPORT.md) | Product management | What's built, what's missing, what should ship first? |
| [ENGINEERING-REPORT.md](ENGINEERING-REPORT.md) | Engineers | How does it work, what's verified, what needs fixing? |

Alongside them, a backlog written from the same review:

| Document | For | Contents |
|---|---|---|
| [25-web-platform-feature-stories.md](25-web-platform-feature-stories.md) | Engineers picking up work | 25 stories with full implementation plans, junior through senior, covering the web-platform topics the existing backlogs don't reach — metadata and SEO, rendering strategy, bundle size, HTTP caching, accessibility, i18n, offline, client storage, cross-tab concurrency, CSP, telemetry, end-to-end testing, password reset, account deletion. Planning only; nothing in it is implemented. |

## Which code was reviewed

Read this before the reports, because the repository's branch layout is genuinely confusing.

The review covers **the files on disk at the repository root**. Those files are byte-identical to
the branch `release/small-production-20260907` (`90873c3`, pushed to GitHub) — all 3,178 tracked
paths were compared by content hash and none differ. That branch holds course version 8: 2,850
units, plus the Docker/CI/Vercel deployment path, the mobile sync worker and the newer test
files.

The trap is that the root checkout is on a **different, older** branch,
`content/tiers-quests-double-content` (`caa18dc`, course version 6, 114 units), and the release
branch is checked out separately in a gitignored worktree at `.tools/release-worktree`. So
`git status` at the root reports 63 modified and 2,790 untracked files that are in fact committed
and pushed on a branch it is not looking at. `main` is further back again, at 51 units.

**Nothing is at risk**, but a `git clean` or `git checkout` at the root would discard files that
merely look untracked. The engineering report's §7.1 covers this and recommends picking a trunk.

An earlier draft of these reports got this wrong and called it a critical "six weeks of
uncommitted work" finding. That claim has been corrected in all four documents; the corrections
are marked in place rather than quietly deleted.

## Method

Findings are based on reading the source, and on checks run during the review rather than
reported from documentation:

- `pnpm test` — 512 pass, 2 fail (environmental), 5 skipped (need a test database)
- `pnpm typecheck` — 10/10 tasks pass, including the production web build and its packaging verifier
- `pnpm audit --prod --audit-level=moderate` — no known vulnerabilities
- Direct measurement of the compiled course bundle for every content figure quoted

## The short version

The platform is finished and verified to an unusually high standard. Two content problems block
a public launch: **no audio has been recorded** (13,316 clips referenced, zero present), and **no
fluent Tagalog speaker has reviewed the machine-generated curriculum**. Separately, the branch
layout described above should be settled — `main` is three branches and 2,799 units behind the
work.
