# Aral — Engineering Report

**Audience:** Software engineers · **Date:** 9 September 2026 · **Reviewer:** Opus 5
**Branch:** the files on disk at the repository root, byte-identical to
`release/small-production-20260907` @ `90873c3` (pushed). The checked-out branch is older — §7.1.
**Verification performed for this report:** full `pnpm test`, full `pnpm typecheck` (which runs
the production web build), `pnpm audit --prod`, and direct measurement of the compiled bundle.

---

## 1. Verified state

| Check | Result |
|---|---|
| `pnpm typecheck` | **10/10 tasks pass** (includes `@aral/web` production build) |
| `pnpm test` | **512 pass, 2 fail, 5 skipped** — see §6 |
| `pnpm audit --prod --audit-level=moderate` | **No known vulnerabilities** |
| Web production build | Passes its own packaging + JS-budget verifier: initial JS **2.15 MB** per learning route (budget 3 MB); Vercel API trace **4.7 MB** after excluding 2,916 static assets (54.8 MiB) |
| Compiled content | v8 · 2,850 units · 11,397 lessons · 102,550 exercises · 1,231 vocab entries |

Source size: ~15,600 lines of non-test TypeScript/JS, ~3,950 lines of tests, ~854,000 lines of
authored/generated YAML content (31 MB).

---

## 2. Architecture

```
apps/
  api/      Fastify 5 + Drizzle + PostgreSQL — auth, /sync, content serving   (~680 LOC)
  web/      Next.js 15 App Router + React 19 — also hosts the API in-process  (~3,100 LOC)
  mobile/   Expo SDK 53 / RN 0.79, expo-router, expo-sqlite                   (~2,550 LOC)
packages/
  core/     Pure TS game engine — zero platform deps, 163 tests               (~1,600 LOC)
  content/  YAML sources + Zod schema + compiler + template generator
  db/       Drizzle schema + migrations
  ui/       Design tokens; generates dist/tokens.css for web
  config/   Shared tsconfig
```

Two decisions carry the whole design and both hold up:

**Shared logic, native UI.** Every rule — grading, session state machine, hearts, streaks, XP,
combo, quests, achievements, tier unlocking, review queue — lives in `packages/core` as pure
functions. Neither client re-implements a rule. `isLessonUnlocked` was moved into core
specifically because it had been duplicated and was drifting.

**Event-sourced progress.** Clients append `ProgressEvent`s with client-generated UUIDs;
`POST /sync` is the only write path; both the server and the clients derive state with the same
`reduceEvents` fold ([`packages/core/src/events.ts`](../packages/core/src/events.ts)). The
database stores one `progress_events` table — no `user_state`, no XP cache. Offline conflict
resolution falls out for free: replays are no-ops keyed by event id, streaks use the device's
recorded timestamp, hearts replay with regeneration.

The derived-state discipline goes further than usual and is worth understanding before touching
anything: **daily quests and achievements are also derived**, not claimed. There is no
`quest_claimed` event, so there is nothing for a hostile client to forge — the reducer keeps
per-day counters, checks the day's quest targets after each completion, and credits the reward
itself. The day's quest *set* is a pure function of the local day key (FNV-1a seeded shuffle),
so every client and the server independently draw the same three. Quest targets read
`dayStats.lessonXp` and never `questXp`, so a reward can never complete the quest that paid it.

---

## 3. Security posture

Genuinely solid; the review found no exploitable defect.

**Auth** ([`apps/api/src/routes/auth.ts`](../apps/api/src/routes/auth.ts),
[`apps/api/src/auth.ts`](../apps/api/src/auth.ts))
- Argon2 password hashing (`@node-rs/argon2`), JWT access tokens via `jose` (HS256, 15 min),
  subject validated as a UUID on every request.
- Refresh tokens are random 48-byte values stored only as SHA-256 hashes, organised into
  **families**. Rotation is single-use; presenting a rotated token outside a 60-second grace
  window revokes the entire family (reuse detection). Inside the grace window it returns 409 —
  that grace exists because reuse detection originally logged out anyone with two tabs open.
- Refresh and logout both take a `FOR NO KEY UPDATE` row lock on the user, so a replacement
  INSERT cannot race a logout DELETE and resurrect a revoked family.
- Auth routes carry a tighter 10/min rate limit than the global 300/min, because argon2 is
  deliberately expensive and would otherwise be a CPU-exhaustion vector.

**Sync** ([`apps/api/src/sync-validation.ts`](../apps/api/src/sync-validation.ts))
- Per-event Zod validation with a `rejected` list rather than whole-batch rejection —
  deliberately, so one malformed event cannot wedge a client outbox that retries forever.
  The comment explains the poison-message reasoning; don't "simplify" it.
- XP is clamped to the *authored* lesson value plus the combo ceiling; practice replays clamp
  to `PRACTICE_XP`; unknown lesson ids (bundle skew) clamp to the catalog max rather than
  rejecting, so a newer client doesn't lose progress.
- `maxCombo` is clamped to the lesson's own exercise count — a session cannot answer more
  questions than it contains, and combo quests pay XP off that number.
- Future `occurredAt` clamps to now (clock-tamper guard), and the timestamp schema is
  `int().min(0).max(MAX_SAFE_INTEGER)` because a bare `z.number()` accepted values the `bigint`
  column rejects on INSERT — one such event used to 500 the entire batch.

**Environment** ([`apps/api/src/env.ts`](../apps/api/src/env.ts)) refuses to start outside
development without a ≥32-byte `JWT_SECRET` that isn't a placeholder, validates
`DATABASE_URL`, `PORT`, `TRUST_PROXY`, `CORS_ORIGIN` (origins only, no paths) and the refresh
grace window.

**Content routes** use strict allowlist regexes for bundle and audio filenames — the only thing
between a URL and `readFileSync` — with tests for encoded traversal.

**Error handling** returns generic 500s and logs internally; pg error strings can carry query
fragments. Auth headers and cookies are redacted from logs. `x-content-type-options: nosniff`
and `cache-control: no-store` on everything but `/content/`.

**Supply chain.** Two transitive vulnerabilities that upstream can't fix in Expo's dependency
tree are handled with documented local forks under [`vendor/`](../vendor/) — `image-size` and
`decode-uri-component` — each carrying provenance, upstream commit, registry integrity hash and
license, plus dedicated security test suites that run the patched parsers against malicious
inputs in killable subprocesses. This is unusually careful work.

---

## 4. Content pipeline

YAML in [`packages/content/course/en-tl/`](../packages/content/course/en-tl/) → Zod schema
validation → semantic validation → immutable versioned JSON bundle.

The **semantic validator** ([`packages/content/src/validate.ts`](../packages/content/src/validate.ts))
is the most valuable part and refuses to publish:
- an exercise whose word bank cannot spell any accepted answer (unwinnable — the learner loses
  hearts with no way through), using a backtracking matcher that handles multi-token chips;
- a `choice` whose answer is duplicated among distractors after normalization (case- and
  accent-insensitive — two visually identical buttons where one grades wrong);
- `match_pairs` with duplicate values on either side;
- `arrange` tokens already in answer order (solved by tapping left to right) or with spares;
- a `dialogue` whose blank count doesn't match the `___` in its lines (silently shifts every
  later answer);
- duplicate lesson/exercise/vocab ids, or tiers whose units aren't contiguous.

**Most units are generated.** 2,850 unit files are produced by
[`packages/content/generator/`](../packages/content/generator/) from a lexicon and per-tier
grammar focus modules. Edit the generator, not the files. A `review` script applies repeatable,
deterministic corrections (comparatives, linkers, English proofreading, invalid noun/verb
pairings), and CI asserts it is idempotent by re-running it and requiring `git diff --exit-code`.

**Build outputs** are split by consumer, which is a good piece of work:

| Artifact | Consumer | Size |
|---|---|---|
| `course_en_tl_v8.json` | mobile binary, native update path | 26.8 MB |
| `web/index.json` + 2,850 `unit-<hash>.json` + `vocab-<hash>.json` + 64 `review-<hash>.json` | web | 1.85 MB index, 40 MB total |
| `sync_catalog.json` | API (`lessonId`, `xp`, `exerciseCount` only) | 648 KB |
| `manifest.json`, `audio_texts.json` | version negotiation, TTS fallback | — |

The API deliberately never parses the full course: it loads only the compact catalog
([`apps/api/src/catalog.ts`](../apps/api/src/catalog.ts)) — a ~94% reduction in startup JSON —
and cross-checks the manifest and catalog versions agree.

---

## 5. Deployment

Two paths, both exercised in CI ([`.github/workflows/release-check.yml`](../.github/workflows/release-check.yml)):

**Single host** — [`Dockerfile`](../Dockerfile) + [`docker-compose.prod.yml`](../docker-compose.prod.yml)
+ Caddy for HTTPS. A one-shot migration service must succeed before the API starts; the API must
pass a readiness check (DB connectivity *and* compiled content present) before web and proxy
start. Runbook in [`docs/RELEASE.md`](../docs/RELEASE.md).

**Vercel** — one Next.js project. The Fastify app runs **in-process** inside a
`pages/api/[[...path]].ts` catch-all: the raw request stream is handed to
`app.server.emit("request", …)` so body limits, auth, rate limiting and transaction handling are
byte-identical to the standalone host. Large content requests are 307-redirected to
`/_course/` static assets to dodge the function response-size limit, and a post-build script
plus an independent verifier strip full-course JSON from the API trace (Next 15.5 doesn't
normalise Windows backslashes in exclusion globs — hence
[`scripts/finalize-vercel-trace.mjs`](../scripts/finalize-vercel-trace.mjs)). Guide in
[`docs/VERCEL.md`](../docs/VERCEL.md).

CI on every PR: production container build, fresh Postgres + migrations, database integration
tests, `pnpm release:check`, Android **and** iOS Expo production exports, 39 account/progress
smoke checks through Caddy over verified HTTPS, and a proxy smoke suite covering redirects, TLS,
security headers and request-body limits.

`/ready` is a real readiness probe: it fails closed if content is missing and issues a
`LIMIT 0` query naming the columns later migrations add, so a half-migrated database fails
readiness without reading any personal data.

---

## 6. Test suite

| Package | Result |
|---|---|
| `@aral/core` | 163 pass (13 files) |
| `@aral/content` | 72 pass |
| `@aral/api` | 71 pass, **5 skipped** (need `TEST_DATABASE_URL`) |
| `@aral/web` | 23 pass |
| `@aral/mobile` | 183 pass, **2 fail** |

**The 2 mobile failures are environmental.** `image-size-security.test.ts` spawns a child Node
process with a 2-second deadline to prove the patched ICNS parser doesn't hang; two cases hit
`spawnSync ETIMEDOUT` on this host. [`docs/PERFORMANCE.md`](../docs/PERFORMANCE.md) records that
an *empty* Node process needs 9.5 seconds to start on this machine, and that a direct diagnostic
rejects all five inputs in 0.4–3.5 ms. So the parser is fine and the deadline is too tight for
this box — but the suite is red, which means it can no longer distinguish a real hang from slow
startup. Worth raising the deadline or making it host-relative.

[`docs/TESTING.md`](../docs/TESTING.md) is 318 lines documenting *why every test exists*, with
regression guards called out inline. Read it before deleting a test that looks redundant —
several encode closed exploits (unlimited XP farming, perfect-practice achievement farming, the
timezone-500 that permanently bricked an account, the refresh-race logout).

---

## 7. Findings

Ordered by what I'd fix first. None are exploitable security defects.

### 7.1 — Branch topology is confusing, and it fooled this review *(medium)*

**Correction.** An earlier draft of this report called this finding "the working tree is not
committed (critical)". That was wrong. I read `git status` on the checked-out branch and did not
check the others. The work is committed and pushed.

What is actually going on:

- The main checkout at the repository root is on `content/tiers-quests-double-content` @ `caa18dc`
  — course version 6, 114 units.
- A second worktree at `.tools/release-worktree` (the path is gitignored, so it is easy to miss)
  is on `release/small-production-20260907` @ `90873c3`, which is pushed to `origin` and holds
  course version 8, 2,850 units, plus the Docker/CI/Vercel path, the mobile sync worker, the web
  content loader, progress storage and the newer test files.
- The files on disk at the repository root are byte-identical to that release branch. All 3,178
  tracked paths were compared by `git hash-object`; **zero differ**. So `git status` on the
  checked-out branch reports 63 modified and 2,790 untracked files that are, in fact, committed
  on a branch it is not looking at.
- `main` is further back still, at `517a4a4` — 51 units.

Nothing is at risk, but the arrangement is a trap: the obvious command reports alarming output,
and a `git checkout` or `git clean` at the root would discard files that look untracked. Pick a
trunk, merge the release branch toward it, and either remove the extra worktree or note it in
[`CLAUDE.md`](../CLAUDE.md) beside the existing OneDrive warning.

### 7.2 — Mobile still carries the monolithic bundle *(high)*

The web app was refactored to load content per-unit; mobile was not.
[`apps/mobile/src/lib/content.ts`](../apps/mobile/src/lib/content.ts):

- `require("@aral/content/bundle")` embeds and parses the full **26.8 MB** JSON at startup, on
  the JS thread, every launch.
- `kvSet("bundle", fresh)` in `refreshBundleIfNewer` serialises that whole object back to a
  string and writes it into a single SQLite `TEXT` row **synchronously** (`db.runSync`).
- The same function downloads all 26.8 MB in one request to apply a content update.
- `findLesson` linearly scans 2,850 units × their lessons on every call.

At 114 units this was fine. At 2,850 it is an install-size, cold-start and low-end-device
problem, and the synchronous write is a main-thread stall of seconds. The web-side split
artifacts already exist — the natural fix is to teach mobile to consume per-unit files (or ship
a per-tier bundle) and to build a lesson index once at startup instead of scanning.

### 7.3 — Tier unlocking is unreachable by progression *(high, product-visible)*

[`packages/core/src/tiers.ts`](../packages/core/src/tiers.ts) `isTierUnlocked` requires
`prevLessons.every(id => done.has(id))`. Foundations is 3,597 lessons, so no learner will ever
open Everyday Tagalog by playing. `tier_started` placement is the only real path. The logic is
correct and well-tested; the *threshold* is what content growth invalidated. Consider a
percentage threshold, or gating on a designated final unit.

### 7.4 — `/me` and `/sync` re-fold the whole event stream per request *(medium)*

[`apps/api/src/progress.ts`](../apps/api/src/progress.ts) selects every event for the user,
ordered, and folds it on every call. Correct and deliberately simple — the README flags a cache
table as the escape hatch — and fine at today's volumes (a daily learner generates a few
hundred events a year). Worth a snapshot table if a heavy user's event count reaches the
low tens of thousands, or if `/sync` latency becomes visible. Note the response also carries
`completedLessonIds` in full, which grows with the same curve.

### 7.5 — iOS dark mode can't follow the system *(low, concrete bug)*

[`apps/mobile/app.json`](../apps/mobile/app.json) sets `"userInterfaceStyle": "light"`, which
pins iOS appearance to light — so `useColorScheme()` in
[`apps/mobile/src/theme.tsx`](../apps/mobile/src/theme.tsx#L82) always returns `"light"` and the
system-following branch is dead. The manual toggle still works. Set it to `"automatic"`.

### 7.6 — Mobile is not distribution-ready *(medium, scoping)*

No `eas.json`, so no build profiles exist — `expo export` works (CI proves it) but there is no
configured path to a signed store build. No app icon, splash screen, or store assets.
`app.config.js` does correctly refuse to build a release without an HTTPS `EXPO_PUBLIC_API_URL`.

### 7.7 — Production runs TypeScript through `tsx` *(low)*

The API container's `CMD` is `node --import tsx src/index.ts`; there's no compiled JS output.
It works and keeps one source of truth, but it moves transpilation into every cold start and
means the artifact that ships was never independently type-emitted. Fine for now; revisit if
cold-start latency matters on Vercel.

### 7.8 — Per-app `@types/react` entries contradict the documented rule *(cosmetic)*

[`CLAUDE.md`](../CLAUDE.md) says `@types/react` is pinned by a root pnpm override and per-app
versions shouldn't be added — but both `apps/web` and `apps/mobile` list `~19.0.14` in
devDependencies while the override is `~19.0.10`. The override wins, so nothing is broken; the
entries are just misleading. Remove them or update the note.

### 7.9 — Content quality is mechanically verified, not linguistically *(see product report)*

The compiler guarantees structural correctness of all 102,550 exercises. It cannot guarantee
the Tagalog is right. [`docs/OPUS-DOC.md`](../docs/OPUS-DOC.md) §3.2 documents an earlier review
round where `votes.every(v => v.accept)` returned `true` for an empty vote array, so ~25
answer-changing edits were recorded as approved with zero approvals. That specific bug is in a
throwaway orchestration script, not in shipped code — but the resulting content did ship, and
the recommended re-review has not happened.

Measured shape of the curriculum, for context when planning: 102,550 exercises over ~43,650
distinct Tagalog sentences, ~2,133 distinct word forms, 1,231 vocab entries, and 154 distinct
unit tips across 2,850 units (each tip repeats ~18×).

### 7.10 — No recorded audio exists *(see product report)*

13,316 audio refs; the `packages/content/audio/` directory does not exist. Both clients fall
back to device TTS, which the spec's own AUD-04 rules out for lesson audio.
[`packages/content/scripts/generate-audio.mjs`](../packages/content/scripts/generate-audio.mjs)
exists for build-time Piper synthesis and appears never to have been run.

---

## 8. Notes for whoever works here next

- **`pnpm content:build` before anything bundles web or mobile.** `packages/content/dist` is
  gitignored; the same applies to `@aral/ui` (its build generates `dist/tokens.css`). Turbo
  handles ordering for `pnpm build`.
- **Add features to `packages/core` first, with tests, then wire the UI per app.** Both clients
  and the server run the same reducer; a rule that lives in a component will drift.
- **Don't add state-mutation endpoints.** `/sync` is the only write path by design.
- **Don't add a claim endpoint for quests or achievements.** The whole anti-forgery property
  depends on rewards being derived inside `reduceEvents`.
- **Read the comment before simplifying** — the unusual-looking code in this repo is mostly
  closed bugs, and the comments say which. Examples: the per-event `rejected` list, the
  60-second refresh grace, `Object.freeze` on `emptyDayStats`, the mastered-before-missed
  ordering in the reducer, and the `dayStats` 90-day trim that deliberately does not trim
  `xpByDay`.
- **Local Postgres is on 5433**, not 5432. `docker compose up -d` → `pnpm db:migrate` →
  `pnpm api:dev` → `pnpm smoke` (39 end-to-end checks).
- **Database integration tests need `TEST_DATABASE_URL`** pointed at an isolated database, or
  they silently skip — as they did in this review.
- **OneDrive can dehydrate gitignored build output** into cloud placeholders and break builds
  with `EINVAL: invalid argument, readlink`. Delete the directory, rebuild, re-pin with
  `attrib +P <dir> /s /d`.

---

## 9. Assessment

The platform is done and the quality bar is high: correct offline sync, real cheat resistance,
clean typecheck across ten build tasks, a security posture with no findings, documented
supply-chain forks, and CI that builds production containers and both mobile bundles on every
change. The documentation — `TESTING.md`, `PERFORMANCE.md`, the reverse-engineered ADRs, and an
unusually candid session record — is better than most funded projects produce.

The open engineering work is a consequence of content growth outrunning two client assumptions
(mobile's monolithic bundle, the tier threshold), plus one repository hygiene problem that
should be fixed before anything else. The open *product* work — audio and a fluent-speaker
review — is not engineering work at all.
