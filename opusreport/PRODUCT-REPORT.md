# Aral — Product Report

**Audience:** Product management · **Date:** 9 September 2026 · **Reviewer:** Opus 5
**Branch reviewed:** the files on disk at the repository root, which are byte-identical to
`release/small-production-20260907` (pushed). The checked-out branch,
`content/tiers-quests-double-content`, is older — see the engineering report §7.1.

---

## 1. What Aral is

A free, Duolingo-style course teaching **Tagalog to English speakers**, aimed at absolute
beginners. Three surfaces — a web app, an iOS/Android app, and an API — share one game engine,
so a rule change lands identically everywhere. The original specification lives in
[`SPEC.md`](../SPEC.md); the product has met or exceeded almost all of its v1 goals.

**The guest-first model is built and working.** Both clients are fully playable with no account
and no backend; progress lives on the device. Registering later adopts that progress. This is a
real acquisition advantage and it needs no further work.

---

## 2. Feature inventory

### Shipped on both web and mobile

| Area | What learners get |
|---|---|
| **Lesson player** | 7 exercise types: multiple choice, tap-the-words translation (both directions), listening, matching pairs, fill-in-the-blank, word-order arrange, and multi-blank dialogue. Wrong answers re-queue to the back of the session, Duolingo-style. |
| **Hearts** | 5 max, −1 per mistake, +1 every 4 hours, refill by replaying a finished lesson. Works fully offline (computed from timestamps). |
| **Streaks** | Rolls over at *local* midnight using the device's timezone. Offline completions count from when they happened, not when they synced. |
| **XP & levels** | XP per lesson, +5 for a flawless run, a combo bonus from the 3rd consecutive correct answer (capped). Levels follow a published quadratic curve with no cap; finishing the entire course would reach roughly level 85. |
| **Daily quests** | 3 rotate per day from a pool of 12, identical for everyone on a given date, worth bonus XP. |
| **Achievements** | 21 badges across 3 tiers, from "first lesson" to "complete the course". |
| **Mistake review** | Missed exercises enter a per-learner queue; a review session serves the 10 oldest. Mastering one clears it. |
| **Difficulty tracks** | 4 tracks. A learner who already speaks some Tagalog can place directly into a later one instead of starting at "Kumusta". |
| **Phrasebook** | 1,231 searchable vocabulary entries; search tolerates accents and punctuation. |
| **Stats** | Daily goal, last-14-days chart, activity summary, achievement gallery. |
| **Accounts** | Register / log in / log out, progress syncs across devices, guest progress merges on sign-up. |
| **Themes** | Light and dark. |

### Web-specific

Course search across topics and lesson titles, completed/unfinished filters, paginated unit
browsing (12 units per page), a "next lesson" hand-off on the completion screen, skip links,
visible keyboard focus, reduced-motion support.

### Mobile-specific

Offline-first: the course ships inside the app binary, progress queues in a local outbox and
flushes when connectivity returns, newer course versions download in the background without
blocking play.

### Built but inert

- **Advertising.** The interface for rewarded and interstitial ads exists in the shared engine
  and the mobile app points at a no-op implementation. No ad network is integrated. Heart
  refills are practice-only today, on every platform.

### Not built (and correctly so — the spec called these out of scope for v1)

Speech recognition / pronunciation grading, leaderboards, friends, stories, chatbots,
languages other than English→Tagalog.

---

## 3. The curriculum, honestly measured

Headline figures, verified against the compiled bundle:

| Track | Units | Lessons | Exercises |
|---|---:|---:|---:|
| Foundations | 900 | 3,597 | 32,336 |
| Everyday Tagalog | 850 | 3,400 | 30,594 |
| Conversational | 800 | 3,200 | 28,821 |
| Mastery | 300 | 1,200 | 10,799 |
| **Total** | **2,850** | **11,397** | **102,550** |

Exercise mix: translation 32,842 · multiple choice 22,465 · fill-in-the-blank 11,599 ·
matching 11,399 · listening 11,398 · word-order 9,341 · dialogue 3,506.

### What those numbers mean in practice

Underneath the 102,550 exercises sits a much smaller teaching surface:

- **1,231 vocabulary entries**
- **~2,133 distinct Tagalog word forms** across the entire course
- **~43,650 distinct Tagalog sentences** (so each sentence appears in roughly 2–3 exercises)
- **154 distinct grammar tips** shared across 2,850 units — the same tip repeats about 18 times

This is not a criticism of the vocabulary size: ~1,200 items is a legitimate
beginner-to-lower-intermediate course, in the same range as mainstream apps. It *is* a
statement about shape. **Aral currently teaches an A2-sized vocabulary across a course sized
for years of daily use.** The extra volume is drill and recombination, not new material.

Two consequences you should decide about deliberately:

**a) Nobody will ever finish, or even finish a track.** At one lesson a day, Foundations alone
is a decade. Completing the course is worth ~180,015 XP, or level 85.

**b) Track progression is effectively unreachable.** By design, Everyday Tagalog opens only
when *all 3,597* Foundations lessons are done. In practice the only way into a later track is
the "I'm not a beginner" placement feature. That feature works well and is well-tested — but it
was designed as a shortcut for experienced learners, and it has quietly become the sole path.

**Recommendation:** pick a *launch course* — a few hundred lessons per track — and present the
rest as optional extra practice, or re-tune track unlocking to a percentage rather than
completion. Either is a small change; the current setting is the one that ships by accident.

---

## 4. The two launch blockers

### Blocker 1 — There is no audio

The course declares **13,316 audio clips**. **Zero exist.** There is no audio directory in the
repository at all.

Both clients fall back to the device's built-in text-to-speech with a Filipino voice. That
fallback is well engineered — it speaks the correct sentence, slowed to 85% rate, and resolves
gracefully when no voice is installed — but the project's own specification (AUD-04) explicitly
forbids runtime device speech for lesson audio, precisely because Tagalog voice quality and
availability vary wildly across phones and desktops.

Concretely at risk:

- **11,398 listening exercises** ("tap what you hear") are the core casualty. Without a voice
  installed, the learner sees an "audio unavailable" state.
- Pronunciation learning across the whole product depends on a voice the project does not
  control.

Two paths, both already scaffolded:

1. **Record a native speaker.** Highest quality. The original plan estimated a few weekends for
   ~600–900 clips; the course has since grown twentyfold, so scope this to the launch slice.
2. **Generate once at build time** with free local text-to-speech (Piper). A generation script
   exists at [`packages/content/scripts/generate-audio.mjs`](../packages/content/scripts/generate-audio.mjs)
   and has never produced output — the audio directory it writes to doesn't exist. This is the
   faster path: consistent across devices, offline, zero recurring cost, and clearly better than
   per-device synthesis. **One caveat to check first:** the script needs a Piper Tagalog voice
   model, and its own comments hedge on whether one exists ("`tl_PH` if available"). Verify a
   usable voice before planning around this option.

### Blocker 2 — No fluent speaker has reviewed the course

The curriculum is produced by a template generator with automated grammar rules
([`packages/content/generator/`](../packages/content/generator/)). The mechanical quality
control is genuinely strong — the compiler refuses to publish an exercise that cannot be
solved, one already solved by tapping left-to-right, one with a duplicate distractor, or a
dialogue whose blanks don't line up.

But mechanical validity is not linguistic correctness, and the project's own release notes say
so: *"This is not a fluent-speaker review of every generated sentence."*

One earlier review round is documented with unusual candor in
[`docs/OPUS-DOC.md`](../docs/OPUS-DOC.md) §3.2: a spend limit killed 192 of 253 reviewing
agents, and an acceptance bug (`[].every()` returns `true`) meant edits whose reviewers had
died were recorded as approved with **zero** approvals. The author flagged ~25 answer-changing
edits as never independently confirmed and recommended re-running that pass.

An earlier, thorough correction round *did* happen and is documented in
[`docs/CONTENT-REVIEW-FINDINGS.md`](../docs/CONTENT-REVIEW-FINDINGS.md) — around 70 real
Tagalog fixes covering `ng`/`nang`, linkers, aspect, focus/case, and prefix orthography. That
work is good and visible. It covered 114 units. The course is now 2,850.

**This is the highest brand risk in the product.** Teaching wrong Tagalog is the one failure a
language app cannot recover from reputationally. The mitigation is proportionate: don't review
102,550 exercises — review the launch slice, and lean on the fact that the generator's
templates are shared, so fixing a template fixes thousands of exercises at once.

---

## 5. Product risks below the blockers

| Risk | Detail | Suggested response |
|---|---|---|
| **Course map navigation at 2,850 units** | Web paginates 12 units per page — that's 75 pages inside Foundations alone. Search and filters exist and help. Mobile scrolls a long list per track. | Test with real users. Consider surfacing "continue" much more prominently than browsing. |
| **Repetitive grammar tips** | 154 tips across 2,850 units means the same note appears ~18 times. | Low effort: suppress a tip the learner has already seen, or write more. |
| **Mobile app weight** | The whole 26.8 MB course is embedded in the app binary and parsed at every launch. The web app was refactored to load content per-unit; mobile was not. | Engineering item — see the engineering report. Affects install size, cold-start time and low-end devices. |
| **No monetization path is live** | Free is fine for launch, but hearts have no paid or ad-based refill, so the hearts system currently only creates friction with no counterpart. | Decide whether hearts should exist at all at launch. |
| **Mobile isn't store-ready** | No build profiles, no app icon or splash screen, and an iOS setting forces light appearance so system dark mode won't follow automatically. | 1–2 weeks of setup work; web can launch first. |

---

## 6. Quality and verification state

This is where the project is genuinely strong, and it should inform how much you trust changes.

- **512 automated tests pass.** Core game engine 163, content validators 72, API 71 (plus 5
  database tests skipped locally), web 23, mobile 183.
- **2 tests fail on the review machine only** — an image-parser security check whose subprocess
  budget is too tight for this particular Windows host. Documented, environmental, not a product
  defect.
- **Production dependency audit: no known vulnerabilities.**
- **Continuous integration** builds real production containers, migrates a fresh database,
  exercises accounts and progress over verified HTTPS, and exports Android and iOS production
  bundles on every change.
- Every test is documented in [`docs/TESTING.md`](../docs/TESTING.md) with *why it exists* —
  many encode real bugs that were found and fixed. This is unusually good practice and worth
  preserving.

Anti-cheating deserves a specific mention because it is a product decision that was made well:
XP, quests and achievements are all *derived from the event history*, not claimed by the client.
There is no "give me my reward" request an attacker could forge. Known XP-farming exploits were
found and closed.

---

## 7. Backlog

There is a well-structured, already-scoped backlog in [`astradocs/`](../astradocs/):

- **25 junior-friendly stories** with implementation plans — course browser preferences, lesson
  previews, accuracy in the summary screen, favourite vocabulary, a word of the day, a custom
  daily goal, progress export.
- **30 mid-level stories** — global course search, study queues, "why is this locked?"
  explanations, typed translations, attempt-by-attempt recaps, unit notes, a study calendar,
  session management, selective offline audio downloads, printable worksheets.

Each carries an implementation plan and a verification checklist. None of them are blockers;
they are a healthy post-launch roadmap. Worth noting that several — MID-05 "explain why a
lesson is locked" and MID-22 "download selected units for offline audio" — directly address
issues raised in this report.

---

## 8. Recommended sequence

1. **Today:** settle the branch situation. Nothing is at risk — the current course and
   deployment work is committed and pushed on `release/small-production-20260907` — but `main`
   is three branches behind at 51 units, and the everyday checkout sits on a 114-unit branch
   while holding the 2,850-unit files. Pick a trunk and merge toward it before more people touch
   the repository.
2. **This week:** decide the launch course size. This decision gates everything downstream —
   how much needs reviewing, how much needs recording.
3. **Next:** generate build-time audio for the launch slice, so listening exercises actually
   work.
4. **In parallel:** get a fluent Tagalog speaker onto the launch slice, prioritising the
   exercise types that teach an answer (translation, fill-in-the-blank, dialogue) over the ones
   that only recognise (matching, multiple choice).
5. **Then:** deploy the web app and API. Both paths are documented and CI-tested.
6. **After launch:** app-store setup for mobile; then pick from the backlog.

---

## 9. What not to worry about

To be clear about where *not* to spend attention: the platform itself. Authentication, offline
sync, conflict resolution, cheat resistance, cross-device consistency, accessibility, dark mode,
error recovery, deployment, and continuous verification are all done to a standard well above
typical for a solo project — and documented well enough that someone new could pick them up.

The remaining work is language work and a scope decision.
