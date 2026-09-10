# Aral — Executive Brief

**Audience:** CEO / exec staff · **Date:** 9 September 2026 · **Reviewer:** Opus 5
**Repo:** `elirc/aral-tagalog-v2` · **Code reviewed:** the working files, matching the pushed
branch `release/small-production-20260907` (see §4)

---

## The one-paragraph version

Aral is a free Duolingo-style app that teaches Tagalog to English speakers, built solo with
AI assistance. The engineering is genuinely finished: a web app, a mobile app, and an API
share one game engine, progress is tamper-resistant by design, 512 automated tests pass, the
production dependency audit is clean, and there are two documented, CI-verified deployment
paths. The curriculum is enormous — 102,550 exercises. **Two things stand between this and a
public launch: no recorded audio exists at all, and no fluent Tagalog speaker has reviewed the
machine-generated curriculum.** Both are content problems, not software problems. Neither is
expensive in money; both cost calendar time and require a human who speaks the language.

**Recommendation:** hire or partner with one fluent Tagalog speaker, and launch a deliberately
small slice of the course rather than all of it.

---

## What actually exists

| | Status |
|---|---|
| **Web app** (Next.js) | Complete and playable. Course map, 7 exercise types, hearts, streaks, XP, levels, daily quests, achievements, mistake review, phrasebook, stats, dark mode, keyboard accessibility. |
| **Mobile app** (iOS + Android, Expo) | Feature-equivalent, offline-first. Builds and exports in CI. **Not** set up for app-store distribution. |
| **Backend** (Fastify + PostgreSQL) | Accounts, secure token rotation, one hardened sync endpoint, content delivery. |
| **Curriculum** | 4 difficulty tracks, 2,850 units, 11,397 lessons, 102,550 exercises, 1,231 vocabulary entries. |
| **Audio** | **None.** 13,316 clips are referenced by the course; zero are recorded. |
| **Advertising** | Not built. The interface exists; no ad network is wired up. |
| **Live deployment** | None. Deployment is documented and CI-tested, but nothing is running publicly. |

Play without an account works on both platforms — a visitor can start learning with no
sign-up, and registering later adopts their progress. That is a meaningful acquisition
advantage and it is already built.

---

## The four things that matter

### 1. There is no audio, and the fallback is a compromise

Every one of the 13,316 audio references in the course resolves to nothing. Both apps fall
back to the phone's or browser's built-in text-to-speech with a Filipino voice. The project's
own specification explicitly rules this out for lesson audio — device Tagalog voices vary in
quality and availability, and a learner on a device without a Filipino voice gets silence.

This affects an entire exercise type ("tap what you hear," 11,398 exercises) and undercuts the
pronunciation value of the whole product.

**What it takes:** a native speaker recording sessions, or free open-source text-to-speech
generated once at build time (the tooling for this is already written and unused). Cost is
time, not money. Recording the ~1,200 core vocabulary items is a realistic first pass;
recording all 13,316 is not.

### 2. The curriculum is machine-generated and unreviewed by a fluent speaker

The course was produced by a template generator with automated grammar checks and a documented
correction pass. Structurally it is airtight — the compiler refuses to publish unsolvable or
ambiguous exercises. Linguistically, the project's own release notes say plainly: *"This is not
a fluent-speaker review of every generated sentence."*

An earlier review round is honestly documented as partially unverified: a budget interruption
killed most of the reviewing agents and a code bug caused their silence to read as approval.
Roughly 25 answer-changing edits from that round were never independently confirmed.

**This is the single biggest brand risk.** A language app that teaches wrong Tagalog is worse
than no app. The mitigation is straightforward and cheap relative to the stakes: have a fluent
speaker review a launch slice, not the whole course.

### 3. The course is far larger than any learner will finish

102,550 exercises recombine roughly 2,133 distinct Tagalog word forms and 1,231 vocabulary
entries. That is a genuine beginner-to-lower-intermediate vocabulary — comparable to a
mainstream course — but it is stretched across 11,397 lessons of drilling. Finishing the
course would take years of daily use.

There is also a structural consequence: the second track only unlocks after every one of the
first track's **3,597 lessons** is complete. In practice nobody will ever unlock a track by
progressing. The product has a "place me higher" feature that works well, but it is currently
the only realistic way through — which is not what the design intended.

**This is a product-shaping decision, not a bug**, and it is worth making deliberately: ship a
tighter course and keep the rest as optional practice, or re-tune how tracks open.

### 4. The work is safe, but it is spread across branches

An earlier draft of this brief said roughly six weeks of work was uncommitted and at risk. **That
was wrong, and the correction matters: nothing is at risk.** The content expansion, the Docker and
CI setup, the Vercel deployment path and the mobile sync worker are all committed on the branch
`release/small-production-20260907` and already pushed to GitHub. Every one of the 3,178 files
that branch tracks was compared against the working copy by content hash; none differ.

What is true is that the project's work is spread across three branches, and the everyday
checkout sits on an older one. `main` holds a course of 51 units; the working branch
`content/tiers-quests-double-content` holds 114; the release branch holds all 2,850 — and the
release branch is the one the rest of this report describes.

That is a housekeeping matter rather than a risk, but it is worth settling before more people
touch the repository: anyone reading `main` today would see a fraction of the product. **Decide
which branch is the trunk and merge toward it.**

---

## Cost profile

The project was deliberately designed for near-zero running cost, and it succeeds:

- No paid translation, speech, or content-licensing services anywhere.
- Authentication is self-managed rather than a paid provider.
- Content is served as static files, not from the database.
- Both documented hosting paths (one small server, or Vercel's free/hobby tier with managed
  PostgreSQL) run at hobby-tier prices.

Realistic ongoing spend for a launch at small scale: **tens of dollars a month.** The
meaningful costs are human — a fluent-speaker reviewer and a voice for recordings.

---

## What launch requires

| | Effort | Blocking? |
|---|---|---|
| Settle which branch is the trunk | An hour | No, but do it first |
| Fluent-speaker review of a launch slice | Weeks (part-time) | **Yes** |
| Audio for the launch slice | Weeks (recording) or days (build-time synthesis) | **Yes** for credibility |
| Decide the launch course size | A decision, not work | **Yes** |
| Deploy web + API | A day | Yes |
| App-store setup for mobile (signing, icons, store listings) | 1–2 weeks | No — web can launch first |
| Advertising / heart-refill monetization | Weeks | No — free launch is fine |

**Suggested sequence:** pick a launch slice (a few hundred lessons) → review and record that
slice → ship the web app → add mobile once the store paperwork is done.

---

## Bottom line

The hard, expensive, easy-to-get-wrong part — a correct, cheat-resistant, offline-capable
learning platform across three surfaces — is done and tested to a standard well above what a
solo project usually reaches. What remains is language work and a launch decision about scope.
The risk is not that the software fails; it is shipping a large volume of unreviewed language
content and being judged on it.

Detail for the team: [product report](PRODUCT-REPORT.md) · [engineering report](ENGINEERING-REPORT.md)
