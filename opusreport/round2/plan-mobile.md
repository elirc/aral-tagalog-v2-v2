# Mobile lane — round 2 review and plan

Branch `improve/round-2` @ `7db8d63`. Scope `apps/mobile/**` (Expo SDK 53, RN 0.79.5, expo-router 5, expo-sqlite 15.2, expo-av 15.1, new arch). Read-only review; no device on this host. Line numbers refer to the tree at this commit.

Baseline observed: `pnpm --filter @aral/mobile typecheck` clean; `pnpm --filter @aral/mobile test` 182/185 — the 3 failures are the ICNS/HEIF image-parser subprocess deadlines (`spawnSync … ETIMEDOUT`, host-specific, documented in `docs/PERFORMANCE.md`).

Corrections to the earlier reports, so the engineer does not chase ghosts: ENGINEERING-REPORT §7.2 (monolithic bundle) and §7.5 (`userInterfaceStyle: "light"`) are already fixed on this branch (`content.ts:21`, `app.json:8`). §7.6 (no icons/splash/`eas.json`) still stands.

---

## 1. Findings (ranked)

| # | Sev / Conf | Area | Evidence | Failure scenario |
|---|---|---|---|---|
| M-01 | **Critical / high** | storage: content write vs. sync writes | `storage.ts:53-62` `saveContentVersion` runs `db.withTransactionAsync` on the **shared** connection; expo-sqlite 15.2 `SQLiteDatabase.js:92-102` implements it as `execAsync('BEGIN') … task … COMMIT` on that same connection (its own doc comment says non-exclusive). Meanwhile `outboxAdd` (`storage.ts:89`), `commitSync` (`:106`), `switchUser` (`:127`) each run `withTransactionSync` → `execSync('BEGIN')` (`SQLiteDatabase.js:214-224`). No test covers it: the `storage.test.ts` mock has no `runAsync`/`withTransactionAsync`. | A newer bundle downloads at launch (`_layout.tsx:18`) and the ~2,900-row / 27 MB write starts. It runs for seconds while the app is interactive and the sync worker is active (`progress.tsx:96-102` syncs at launch and on every resume). Any sync write in that window: (a) `BEGIN` fails with `cannot start a transaction within a transaction`; (b) `withTransactionSync`'s catch issues `ROLLBACK`, which **rolls back the content transaction** (a ROLLBACK ends the connection's only transaction), then rethrows; (c) the content loop keeps inserting in autocommit, `COMMIT` then throws `no transaction is active`, the catch's `ROLLBACK` throws too, `refreshBundleIfNewer` returns false. Persisted result: the `DELETE content:%` was undone but every row inserted after the collision — including `content:<v>:bootstrap` and `contentVersion` (written last, `storage.ts:59-60`) — is committed. Next launch `downloadedLoader()` (`content.ts:34-44`) adopts version *v* with unit rows missing → "Downloaded content is incomplete." for those units, permanently, because `manifest.version <= course.version` (`content.ts:109`) stops any re-download. If the colliding writer was the user's answer (`LessonPlayer.tsx:237` `hearts_lost`) the rethrow escapes a press handler → fatal JS exception in a release build; if it was the completion effect see M-03. |
| M-02 | **High / high** | content: 15 s abort on a 27 MB download | `api.ts:31` `setTimeout(() => controller.abort(), 15_000)` applies to every request; `content.ts:110` `api.bundle(manifest.bundle)` fetches the full bundle (`packages/content/dist/course_en_tl.json`, 26.8 MB) through it. `res.json()` (`api.ts:42`) parses 27 MB on the JS thread, then `splitCourseBundle` (`content-split.ts:22-27`) re-`JSON.stringify`s all of it. | Below ~14 Mbps sustained the download aborts every launch; the app re-downloads up to 27 MB per cold start on metered data and never applies the update (OFF-04's "download delta in background; never block play" is unmet on both counts). When it does succeed, parse + re-stringify freezes the JS thread for seconds while a lesson may be mid-exercise, and the parsed bundle + string map (~100 MB+ heap) coexist — OOM risk on low-end Android (device check). |
| M-03 | **High / high** | lesson: completion can be lost | `LessonPlayer.tsx:78` sets `completionSent.current = true` *before* `addEvents([event])` at `:110`; `addEvents` → `outboxAdd` is synchronous SQLite and can throw (M-01, disk full, `SQLITE_BUSY`). The completion summary state was already set at `:103`. | The completion screen shows "+15 XP", achievements, level-up — none of it recorded, no retry, `pendingCount` unchanged. The `hearts_lost` write in `check()` (`:237`) has the same exposure and, being in a press handler, crashes instead. |
| M-04 | **High / high** | content: applied "next launch" is false for downloaded users | `storage.ts:55` `DELETE FROM kv WHERE key LIKE 'content:%'` removes the rows the **running** `downloadedLoader` reads lazily (`content.ts:39-43`), contradicting `content.ts:32` ("Applied on the next launch, never mid-session"). | Learner on downloaded v9 gets v10 in the background; every unit not yet opened this session now throws "Downloaded content is incomplete." until restart. Shipped-content users are unaffected. |
| M-05 | Medium / high | perf: 30 s tick re-derives the whole map | `progress.tsx:80-83` includes `tick` in the `progress` memo → `reduceEvents` returns fresh arrays every 30 s → `index.tsx:41-55` `done`/`playable`/`next`/`tracks` all recompute (`tierStatuses` = per tier `tierLessonIds` + `isTierUnlocked` = ~3 passes × 4 tiers × 2,850 units + Set ops on 11,397 lesson ids); `renderUnit` (`:67`) is an inline closure so every mounted row re-renders; `units.indexOf(unit)` (`:75`) is O(2,850) per mounted row. | Periodic jank spike on the course map (and any screen) every 30 s and after every answer. Not a hang; needs a device number. |
| M-06 | Medium / high | perf: search index rebuilt and over-scoped | `index.tsx:60-62` memo deps `[units, hasSearch]` → cleared query drops it to `[]`; the next keystroke rebuilds `normalizeSearch` (NFD + Unicode regex) over **all 2,850 units** including other tracks; `visibleUnits` (`:63-65`) filters all 2,850 per keystroke. | Tens of ms of blocking work on the first character of every search on a low-end phone. |
| M-07 | Medium / medium | perf: 1.85 MB index parsed on the JS thread inside a transition | Shipped reader `content.ts:46-50` is `async` but `read()` is a synchronous `require` of `index-13f426b6….json` (1,845,219 bytes, 2,850 units) evaluated by Hermes during the first course-map render; downloaded reader `content.ts:40` → `kvGet` (`storage.ts:21-29`) does `getFirstSync` + `JSON.parse` of the same 1.85 MB on the JS thread. | First map render blocks touches for the parse duration (spinner is native so it still spins). Inherent to the design; measure on device, defer past the transition, and take the SQLite I/O off-thread for the downloaded path. |
| M-08 | Medium / high | storage: downloaded content never pruned | `content.ts:36` ignores a download once `shipped.bootstrap.version >= version`, `content.ts:54` only drops the legacy `bundle` key. | After an app update that ships ≥ the downloaded version, ~27 MB of `content:*` rows sit in `aral.db` forever. |
| M-09 | Medium / high | a11y: roles, labels, targets | Header buttons `index.tsx:172-180` are 20 pt emoji Pressables with labels but no `accessibilityRole`, ~24×24 pt targets; stat text `:164-171` reads as "fire 3", "heart 4 5"; Start/Practice `:127`, Continue `:241`, review card `:276`, Check/Continue `LessonPlayer.tsx:336-347`, quit `:274` (22 pt, no role), option chips in `ChoiceView:44`, `TapsView:60/75`, `ArrangeView:47/62`, `FillBlankView:44`, `DialogueView:99` and the `Text onPress` blanks `DialogueView:54-64` have no `accessibilityRole="button"`/`accessibilityState.selected`; `MatchView:75` wrong state is colour-only for 400 ms; progress bar `LessonPlayer:277-286` has no role/value; feedback `:330` is not announced; `AuthScreen` inputs `:50-66` have no labels/`textContentType`. (`Pressable disabled` does map to `accessibilityState.disabled` — RN `Pressable.js:209-215` — so disabled states are fine.) | VoiceOver/TalkBack users cannot tell buttons from text, cannot hear which chip is picked, and miss the correct/incorrect result. Targets under 44 pt fail HIG/Material minimums. |
| M-10 | Medium / high | a11y (iOS): no `accessibilityLanguage` | `grep accessibilityLanguage apps/mobile` → none. Tagalog surfaces: `TapsView:41` prompt when `direction === "target_to_base"`, word bank `:81` otherwise and for `listen`; `ArrangeView:53/68` tokens; `MatchView:64` left column (validator: left = target, `validate.ts:89`); `FillBlankView:30-36` sentence; `DialogueView:88` line text; `LessonPlayer:334` correct answer; `words.tsx:174` lemma. | VoiceOver reads Tagalog with the English voice. TalkBack ignores the prop (harmless). `ChoiceExercise` carries no direction flag, so its language cannot be marked reliably — leave it. |
| M-11 | Medium / medium | platform: not store-buildable | `app.json` has no `icon`, `splash`, `android.adaptiveIcon`; no `apps/mobile/assets/`; no `eas.json`; `plugins` lists only `expo-router`, `expo-sqlite` — the `expo-av` plugin (`expo-av/plugin/build/withAV.js`) is not applied, so iOS gets no `NSMicrophoneUsageDescription` while the binary links AVFoundation recording code (App Store Connect ITMS-90683 "missing purpose string" risk; a TestFlight upload must confirm), and Android's `RECORD_AUDIO` is correctly absent. `expo-splash-screen` is **not** resolvable from `apps/mobile/node_modules` (pnpm isolation) — the plugin form of the splash config would fail; the legacy `splash` key is the one that works here. | Default Expo icon in stores; no build profile; possible App Store warning/rejection. |
| M-12 | Low / high | UX: out-of-hearts dead end | Map shows Start regardless of hearts (`index.tsx:126-133`); the player gates at `LessonPlayer:212`. | Tap Start → immediate "You're out of hearts" screen. The gate is a rule and stays; the map should say so first. |
| M-13 | Low / high | lesson: match pairs | `MatchView:42` `setTimeout` never cleared on unmount; `:38` calls `onComplete` synchronously on the last pair so the final pair never renders as matched; `onComplete` is not guarded against a double call. | Instant jump with no closure; a state update after unmount (silent in React 19, still wrong). |
| M-14 | Low / high | UX: update result discarded | `_layout.tsx:18` `void refreshBundleIfNewer()`; the boolean is never surfaced. | Learner never learns a restart brings new content; repeated failing downloads (M-02) are invisible. |
| M-15 | Low / high | UX: deterministic option order | `ChoiceView:31` seed = f(id length, prompt length), `MatchView:25-26` constant seeds. | Same layout on every retry of a re-queued miss and every replay; position memorisation. Grading unaffected. |
| M-16 | Low / high | UX: safe area | `index.tsx:141`, `words.tsx:60`, `stats.tsx:104` use `edges={["top"]}` with 16 pt bottom list padding. | Footer "Log out"/last rows sit under the iOS home indicator. |
| M-17 | Low / high | nav: back on cold deep link | `stats.tsx:117`, `words.tsx:73` `router.back()`. | `aral://stats` opened cold: back does nothing. |
| M-18 | Low / medium | theme: hex outside theme | `index.tsx:123,164`, `stats.tsx:190` (`#fff`), `theme.tsx:46`; `@aral/ui` `font.family` is a CSS string (unusable as RN `fontFamily`, currently unused); tier `color`s in the bootstrap are unused on mobile. | Dark-mode/white-label drift; no scale for type/elevation exists in `theme.tsx` (sizes and paddings are inlined per screen). |
| M-19 | Info | sync worker, account switching | Generation fencing (`sync-worker.ts:81-113`) and archive keys (`storage.ts:126-146`) reviewed against all 12 + 6 tests: no defect found. Refresh token lives in plaintext SQLite (`kv.auth`); `expo-secure-store` is not a dependency, so out of scope this round. | — |

Offline promises vs. reality: **OFF-01 holds** (shipped lessons via `@aral/content/native` lazy `require`s, no network). **OFF-02 holds** (SQLite outbox + worker). **OFF-04 partially**: version compare and background download exist, but it is a full bundle (no delta), aborts at 15 s (M-02), can corrupt the store (M-01) and can break the running session (M-04). **OFF-05 holds** (`regenerate` from timestamps; server clamps).

Rejected as speculative: `removeClippedSubviews` on new-arch iOS (no reproduction on this branch); Hermes `Intl.Collator("fil")` support in `words.tsx:31` (falls back to root collation at worst); `Alert` on Android 14 edge-to-edge.

---

## 2. Implementation plan

Constraints (state in the PR): keep the stack — **no new dependencies** (`pnpm install` collides with other agents; `expo-av` stays; RN core `Animated` is fine); `/sync` remains the only write path; never mutate `UserProgress`; do not touch grading/XP/hearts/unlock/quest rules; OFF-01 must hold; `sync-worker.test.ts` (12) and `storage.test.ts` (6) keep passing untouched unless a signature you own forces a change; freeze lesson content at entry; exactly one completion event per session; every new pure module has vitest coverage; every UI claim has a device check. Verification per item: `pnpm --filter @aral/mobile typecheck` and `pnpm --filter @aral/mobile test` (the 3 image-parser deadline failures are host-specific — ignore). Root `pnpm test`/`pnpm build` are forbidden. Mock Expo modules the way `audio.test.ts`/`storage.test.ts` do (`vi.mock("expo-sqlite")` over `node:sqlite`, hoisted `vi.fn`s).

### P1 — Content store: staged rows, no long transaction, prune at launch (fixes M-01, M-04, M-08)
**Files:** `src/lib/storage.ts`, `src/lib/content.ts`, new `src/lib/content-store.test.ts`.
- New tables (create in the same `execSync` block): `content_versions(version INTEGER PRIMARY KEY, bootstrap TEXT NOT NULL, complete INTEGER NOT NULL DEFAULT 0)` and `content_files(version INTEGER NOT NULL, file TEXT NOT NULL, body TEXT NOT NULL, PRIMARY KEY(version, file))`.
- `saveContentVersion(version, bootstrap, files)`: `INSERT OR REPLACE` the version row with `complete=0`; one `runAsync` per file, **no explicit transaction** (each statement autocommits, so a concurrent `withTransactionSync` never nests); finally `UPDATE content_versions SET complete=1`. Remove `withTransactionAsync` and the unused `kvSetAsync` (grep: no callers).
- `activeContentVersion(shippedVersion, courseId)`: highest `complete=1` version `> shippedVersion` whose bootstrap `id` matches; `readContentFile(version, file)` uses `getFirstAsync` (M-07).
- `pruneContentVersions(keep: number[])`: delete all other versions' rows; also `DELETE FROM kv WHERE key LIKE 'content:%' OR key = 'contentVersion'` (legacy rows, never parsed). Call from `content.ts` once, after first render (`setTimeout(…, 0)` after `loader` selection), keeping `[activeVersion]` — never the version in use.
- `content.ts` `downloadedLoader()` reads the new tables; `refreshBundleIfNewer` unchanged in contract.
**Acceptance:** no `withTransactionAsync` in `apps/mobile`; a `withTransactionSync` write between two file inserts succeeds and both persist; an incomplete version is never selected; after a save the previous version's rows are still readable until prune; prune deletes them and legacy `content:%` keys; a save that stops after N inserts (mock `runAsync` to throw) leaves the previous selection unchanged and is pruned next launch.
**Tests:** `content-store.test.ts` with the `storage.test.ts` mock plus `runAsync/getFirstAsync/getAllAsync` wrappers over `node:sqlite` (make each `runAsync` await a microtask so the interleaving test is real). Cases: the five acceptance bullets, plus `saveContentVersion` never issues `BEGIN` (spy on `execSync`/`execAsync`).
**Device check:** with a v+1 bundle on the API, launch, answer exercises during the download, background/resume mid-write; then restart and open five random units. **Risk/rollback:** schema additive; old `kv` keys are only deleted, never read. Revert = restore the two functions.

### P2 — Bundle download: long timeout, once per launch, update notice (fixes M-02, M-14)
**Files:** `src/lib/api.ts`, `src/lib/content.ts`, `app/_layout.tsx`, `app/index.tsx`, `src/lib/api.test.ts`, new `src/lib/content.test.ts`.
- `request(path, init, { timeoutMs = 15_000 })`; `api.bundle(name)` uses `180_000` and rejects names failing `/^[\w.-]+\.json$/` before interpolation.
- `refreshBundleIfNewer`: run at most once per process (module flag); drop the `fresh` reference right after `splitCourseBundle`; return `{ status: "current" | "updated" | "failed", version }`. Publish through a tiny external store (`useContentUpdate()` via `useSyncExternalStore`, same pattern as `useCourseIndex`).
- Course map shows a dismissible notice card: "New lessons ready — restart Aral to use them." Also show a one-line "Couldn't update lessons — using the built-in course" only when a download failed *and* the user is online (skip if unsure; do not nag offline).
**Acceptance:** 15 s passes without abort for `api.bundle`; abort at 180 s; second call in a launch is a no-op; the notice appears only for `"updated"`.
**Tests:** `api.test.ts` — bundle timeout (fake timers, advance 15 s → pending, 180 s → "timed out"); reject bad names. `content.test.ts` (mock `@aral/content/native` with a 2-unit fixture built by `splitCourseBundle` + `sequentialContentNamer`, `expo-sqlite`, `./api`): equal version → `current`; id mismatch → `failed`, store untouched; newer → `updated` and `saveContentVersion` called with sequential names and a matching bootstrap; network throw → `failed`; repeat call → no second fetch.
**Device check:** throttle to 3G in the OS/dev proxy; confirm one download per launch and the notice after restart. **Risk:** low; the timeout is additive.

### P3 — Durable event writes and the completion effect (fixes M-03)
**Files:** `src/lib/progress.tsx`, `src/components/LessonPlayer.tsx`, new `src/lib/write-queue.ts` + test, new `src/lib/completion-event.ts` + test.
- `write-queue.ts`: `createWriteQueue(write: (events) => void)` returning `{ add(events), flush(), pending }` — a failed `write` keeps the batch in memory (in order, de-duplicated by id) and `flush()` retries; never throws to callers, reports via `onError`. Provider: `addEvents` goes through the queue; `flush()` on the 30 s tick and before `syncNow`; `pendingCount` includes queued-but-unwritten events.
- `completion-event.ts`: `buildCompletionEvent({ session, lessonId, practice, now, id })` returns the exact `ProgressEvent` shape (omit `practice` when false, `missed/mastered` when empty, `maxCombo` when 0). `LessonPlayer` uses it; set `completionSent.current = true` immediately (guarding the effect) but call `addEvents` **before** `setSummary`, and if `addEvents` reports an error render a "Saving…" line on the completion screen that clears when the queue drains.
**Acceptance:** exactly one `lesson_completed` per session (existing ref pattern kept); a throwing write is retried and lands once.
**Tests:** queue — retained on failure, retried in order, no duplicates, `pending` count; builder — 4 shape cases + `practice` review lesson id. **Device check:** complete a lesson, kill the app within 1 s, relaunch → `pendingCount` 1 then synced.

### P4 — Course map performance (fixes M-05, M-06, M-07)
**Files:** `src/lib/progress.tsx`, `app/index.tsx`, `src/lib/content.ts`, new `src/components/UnitCard.tsx`, new `src/lib/course-map.ts` + test.
- Provider: memo `progress` on `[outbox, baseline]` only; expose `clock` (the 30 s tick) in the context so hearts/streak still re-render (`index.tsx` already computes hearts/streak from `Date.now()` at render; `reduceEvents`' `now` is only re-evaluated when events change, which is when it matters).
- `course-map.ts` (pure, tested): `unitPositions(units)` → `Map<id, index>`; `buildUnitSearch(units)` → `string[]`; `filterUnits(units, positions, search, tierId, terms)` (tier pre-filter first). `index.tsx` keeps the search index in a `useRef` built lazily once per `units` and never dropped; `renderItem` via `useCallback`; `UnitCard` is `React.memo` and receives primitives/sets (`position`, `nextLessonId`, `done`, `playable`, `tierTitle`).
- `FlatList`: `initialNumToRender={6}`, `maxToRenderPerBatch={6}`, `windowSize={7}`, `updateCellsBatchingPeriod={50}`, keep `keyExtractor`/`removeClippedSubviews`. No `getItemLayout` (variable heights); "Jump to current unit" (P6) uses `scrollToIndex` with `onScrollToIndexFailed` → `scrollToOffset(averageItemLength × index)` then retry after `requestAnimationFrame`.
- `content.ts`: before reading `bootstrap.indexFile` in either reader, `await new Promise(r => InteractionManager.runAfterInteractions(r))` so the push transition completes first; downloaded reader uses `getFirstAsync` (P1).
**Acceptance:** typing in search does not rebuild the index (test: `buildUnitSearch` called once per `units`); tier filter runs before search; the 30 s tick does not change `progress` identity (assert in a small hook test only if cheap — otherwise device check).
**Device check (low-end Android, Perf Monitor): JS FPS while scrolling Foundations (900 units); frame drop at the 30 s tick; first map open time.

### P5 — Theme scale and shared styles (fixes M-18)
**Files:** `src/theme.tsx`, new `src/theme/tokens.ts` (pure, no RN import), new `no-hex.test.ts`, touch-ups in `index.tsx`, `stats.tsx`.
- `tokens.ts` derives from `@aral/ui`: `type` (xs 12/16, sm 14/20, md 17/24, lg 22/28, xl 28/34, display 34/40 — size/lineHeight), `spacing` re-export plus `xxl: 48`, `radii` + `xl: 24`, `elevation` (`none/sm/md` → iOS shadow + Android `elevation`; dark mode uses border only), `hit` = 44, `onPrimary: "#ffffff"` (the one hex allowed here: white on `primaryFill` is the only ≥4.5:1 pairing in both palettes), `tierColor(id)` from bootstrap `tiers[].color` with fallback `accent`.
- `makeStyles` adds: `iconButton` (44×44, centered), `chip`/`chipSelected`/`chipText`, `statChip`, `sheet` (bottom sheet surface), `skeleton`, `sectionTitle`, `rowButton`. Remove every literal hex from `app/**` and `src/components/**`.
**Tests:** `no-hex.test.ts` scans `app/**/*.tsx` and `src/components/**/*.tsx` for `/#[0-9a-f]{3,8}\b/i` and fails on any hit; `tokens.test.ts` asserts lineHeight ≥ size and `onPrimary` contrast ≥ 4.5:1 against both `primaryFill`s (small luminance helper in the test). **Device check:** light/dark screenshots of map, lesson, completion, words, stats.

### P6 — Header, track selector, unit cards, continue hero, jump-to-current, pull-to-refresh (fixes M-09 part, M-12, M-16)
**Files:** `app/index.tsx`, new `src/components/Header.tsx`, `TrackSelector.tsx`, `ContinueHero.tsx`, `UnitCard.tsx` (P4), `src/lib/course-map.ts`.
- `Header`: `useSafeAreaInsets` top padding; title; level pill; three `statChip`s with `accessibilityRole="text"` and labels ("4 of 5 hearts", "3-day streak", "1,250 XP"); hearts chip at 0 shows "0/5 · next in 12 m" (from `msUntilNextHeart`); phrasebook/stats/theme as `iconButton`s with `accessibilityRole="button"` + labels.
- `TrackSelector`: chips with `accessibilityState={{ selected }}`, locked tracks show a lock glyph and "locked" in the label, `fraction` as "12%".
- `ContinueHero`: tier-coloured accent bar, "Unit 12 · Lesson 3 of 5", primary CTA with `accessibilityRole="button"`; when hearts are 0 and the lesson is not completed the CTA reads "Out of hearts — practice instead" and routes to the review/practice affordance (the player's gate stays as is).
- `UnitCard`: unit number from `positions`; lesson rows are `Pressable` with `accessibilityRole="button"` and label "Lesson 2, Greetings, completed|next|locked"; locked rows `accessibilityState={{ disabled: true }}`; Start/Practice ≥ 44 pt.
- "Jump to current unit" button under the hero when `next.unitIndex` is not among the first 3 visible; `scrollToIndex` per P4.
- `RefreshControl` on the `FlatList`: `onRefresh = async () => { await syncNow(); if (indexError) retryIndex(); }`, tint/colours from theme; `refreshing` cleared in `finally`.
- Bottom safe area: `edges={["top", "bottom"]}` or `contentContainerStyle.paddingBottom = insets.bottom + spacing.md` on map/words/stats.
**Device check:** VoiceOver/TalkBack pass over the header and one unit card (roles, labels, selected/locked states); 44 pt targets via Accessibility Inspector; pull-to-refresh triggers one `/sync` (API log); jump lands on the current unit in Foundations at unit 400+.

### P7 — Lesson player: feedback sheet, animated progress, chips, match states, hearts pulse, combo badge, completion breakdown (fixes M-09 part, M-13, M-15)
**Files:** `src/components/LessonPlayer.tsx`, `src/components/exercises/*.tsx`, new `src/components/FeedbackSheet.tsx`, `src/components/OptionChip.tsx`, `src/lib/a11y.ts`, `src/lib/xp-breakdown.ts` + test.
- `a11y.ts`: `useReducedMotion()` over `AccessibilityInfo.isReduceMotionEnabled()` + `reduceMotionChanged`; `announce(text)` wrapper. All animations below are skipped (jump-cut) when reduced motion is on.
- `FeedbackSheet`: rendered **outside** the `ScrollView`, pinned to the bottom above the safe area (`KeyboardAvoidingView` stays around the whole player); `Animated.timing` translateY 200→0 (native driver, 180 ms); `accessibilityLiveRegion="polite"`, `announce("Correct" | "Not quite. Correct answer: …")`, canonical answer in `TagalogText` (P8); Continue button `accessibilityRole="button"` and auto-focused via `AccessibilityInfo.setAccessibilityFocus` on the sheet.
- Progress bar: `Animated.View` with `transform: [{ scaleX }]` + `transformOrigin: "left"` (native driver), `accessibilityRole="progressbar"`, `accessibilityValue={{ min: 0, max: 100, now }}`. Hearts text becomes a chip that pulses (scale 1→1.25→1, 250 ms) when `hearts` decreases (`usePrevious`).
- Combo badge: after a correct answer with `outcome.comboXpGained > 0` or `state.combo >= COMBO_MIN`, show "🔥 ×{combo} combo · +{gained} XP" in the sheet; fade in; screen-reader text included in the announcement.
- `OptionChip`: shared chip for Choice/Taps/Arrange/FillBlank/Dialogue options — `minHeight: 44`, `accessibilityRole="button"`, `accessibilityState={{ selected, disabled }}`, `hitSlop` 4; used tokens keep `opacity` (no layout jump); the picked row keeps `minHeight: 56` and gets `accessibilityLabel="Your answer: …"`. Option order: `ChoiceView`/`MatchView` take a `seed` prop = `attempt` (component is already remounted per attempt via `key`) so retries reshuffle; grading untouched.
- `MatchView`: explicit `idle | selected | matched | wrong` per tile with glyph (✓ on matched) + border, not colour only; wrong shake (translateX ±6, 3×, 240 ms, native driver, skipped under reduced motion); last pair renders matched for 350 ms before `onComplete` (timeout in a ref, cleared on unmount, `completed` ref guards a double call); tiles `accessibilityRole="button"`, `accessibilityState`.
- Completion screen: XP breakdown list from `xpBreakdown()` — lesson XP (`lesson.xp || DEFAULT_LESSON_XP`), perfect bonus (`PERFECT_BONUS_XP`), combo (`session.comboBonusXp`), practice flat (`PRACTICE_XP`, replaces the others), daily-quest reward (`after.dayStats[day].questXp − before.dayStats[day]?.questXp`), total = event xp + quest reward; goal bar animated; hearts refill line for practice. Continue button role/label.
**Acceptance:** one `lesson_completed` per session (P3 test); XP total shown equals `sessionXp` + quest delta; no `#hex` in components (P5 test); reduced-motion path renders the final state without `Animated.timing`.
**Tests:** `xp-breakdown.test.ts` — first-time perfect with combo; first-time imperfect; practice; quest reward credited; review lesson. **Device check:** VoiceOver reads the sheet on arrival; Reduce Motion on → no animation; keyboard up on fill-blank → sheet and Check reachable; combo badge at 3 correct in a row; hearts pulse on a miss; last match pair shows ✓ before advancing.

### P8 — Tagalog language marking (fixes M-10)
**Files:** new `src/components/TagalogText.tsx`; edits in `TapsView`, `ArrangeView`, `MatchView`, `FillBlankView`, `DialogueView`, `FeedbackSheet`, `app/words.tsx`.
- `TagalogText` = `Text` with `accessibilityLanguage="fil-PH"` (no-op on Android). Apply per M-10's list; `TapsView` prompt only when `direction === "target_to_base"`, word bank only when `base_to_target` or `listen`; `MatchView` left column; `words.tsx` lemma. Leave `ChoiceView` unmarked (no direction flag) and note it.
**Tests:** none pure; **device check:** VoiceOver on iOS reads "Magandang umaga" with the Filipino voice on a Taps prompt, a word-bank chip, a match tile, a fill-blank sentence and a phrasebook lemma.

### P9 — Loading / empty / error states with retry on every screen
**Files:** new `src/components/StateView.tsx` (+ `Skeleton`), `app/index.tsx`, `app/lesson/[lessonId].tsx`, `app/words.tsx`, `app/stats.tsx`, `src/components/AuthScreen.tsx`.
- `StateView` variants: `loading` (skeleton blocks sized like a card, `accessibilityRole="progressbar"`, label), `empty` (glyph, title, body, optional action), `error` (title, body, Retry button with role). Map: index error → `error`; search no-match → `empty` with "Clear search". Lesson: keep the `Notice` flow but use `StateView`; loading shows the lesson title skeleton. Words: same three. Stats: badges section shows a one-line "Badges need the course index — Retry" when `useCourseIndex().error`; add `retry` to that hook's consumer. Auth: inputs get `accessibilityLabel`, `textContentType` (`emailAddress`/`password`|`newPassword`), `autoComplete`, `returnKeyType`; error text `accessibilityLiveRegion="polite"`; deep-link back fallback `router.canGoBack() ? router.back() : router.dismissTo("/")` in words/stats (M-17).
**Device check:** airplane mode → open words (works, shipped), lesson (works), stats; then break the API URL in a dev build → map index still loads (shipped), sync banner shows pending.

### P10 — `app.json`, placeholder assets, `eas.json` (fixes M-11)
**Files:** `app.json`, new `apps/mobile/assets/{icon,adaptive-icon,splash-icon}.png`, new `apps/mobile/scripts/make-placeholder-assets.mjs`, new `apps/mobile/eas.json`, `app.config.test.ts`.
- Generate the three PNGs with a dependency-free Node script (raw RGBA → zlib deflate → PNG chunks with CRC; solid `primaryFill` background, 1024², 1024² with the safe zone, 512²). Commit the PNGs; keep the script for regeneration.
- `app.json`: `"icon": "./assets/icon.png"`, legacy `"splash": { "image": "./assets/splash-icon.png", "resizeMode": "contain", "backgroundColor": "#ffffff", "dark": { "backgroundColor": "#14181d" } }` (the `expo-splash-screen` plugin form is **not** resolvable under pnpm here — verified), `"android": { "adaptiveIcon": { "foregroundImage": "./assets/adaptive-icon.png", "backgroundColor": "#428000" }, "blockedPermissions": ["android.permission.RECORD_AUDIO"] }`, `"ios": { …, "infoPlist": { "ITSAppUsesNonExemptEncryption": false } }`, plugins add `["expo-av", { "microphonePermission": false }]`. Hex in `app.json` is config, not UI — exempt from the no-hex test.
- `eas.json`: `cli.version ">= 12.0.0"`, `build.development` (`developmentClient`, `distribution: internal`), `build.preview` (`distribution: internal`, `android.buildType: apk`, `channel: preview`), `build.production` (`autoIncrement: true`, `channel: production`), `submit.production` skeleton. **No `env` block** — `EXPO_PUBLIC_API_URL` comes from EAS environment variables; `app.config.js` already refuses a non-HTTPS URL for any non-development profile (`app.config.test.ts:32-37`). Add a test: `EAS_BUILD_PROFILE=development` + localhost is accepted.
**Device check / release check:** `npx expo config --type introspect` (read-only) shows icon/splash/permissions merged; a TestFlight upload must show **no** ITMS-90683 mail — if it does, set `microphonePermission` to a string instead of `false`; Play Console permission list shows no microphone.

### P11 — Small fixes bundle
- `MatchView` timer cleanup + double-complete guard (in P7).
- Words/Stats/Map bottom inset (in P6).
- `stats.tsx` goal preset buttons: `accessibilityRole="button"`, `accessibilityState={{ selected }}`.
- `AudioButton`: `accessibilityRole="button"`, `minHeight: 44`, label "Play audio" / "Play sentence".
- `index.tsx` "Start this track" `Alert` → keep, add `accessibilityRole` on its trigger; the review card `Pressable` gets `accessibilityRole="button"` and the nested `View` styled as a button loses its button look-alike or becomes plain text.

Suggested order: P1 → P2 → P3 → P5 → P4 → P6 → P7 → P8 → P9 → P10 → P11. P1–P3 are the correctness core and must land even if the UI work is cut.

---

## 3. Considered and rejected

- **`withExclusiveTransactionAsync` for the content write.** It opens a second connection, so the main connection's sync `BEGIN` no longer nests — but with the default (non-WAL, no `busy_timeout`) setup those sync writes then fail with `database is locked` for the duration of the multi-second write, which is the same crash with a different message. Row-at-a-time autocommit inserts (P1) need no exclusivity.
- **`PRAGMA journal_mode=WAL` + `busy_timeout`.** `busy_timeout` blocks the JS thread while it waits on the main connection; WAL changes file layout for every existing install. Not needed once there is no long transaction.
- **Delta content updates (OFF-04 wording).** Needs an API contract and web-side manifest changes outside this lane. Left as a cross-lane note; P2 makes the full download survivable.
- **`expo-secure-store` for tokens, `expo-audio` to replace `expo-av`, `@shopify/flash-list`, Reanimated.** All new dependencies — forbidden this round. RN core `Animated` covers every animation in P7.
- **`getItemLayout` on the course map.** Unit cards have 1–5 lesson rows plus optional description/tip; fixed heights would misplace the scroll. `scrollToIndex` with the failure fallback is enough.
- **Reordering `completionSent` after `addEvents`.** Alone it would re-run the effect on the next `progress` change and could emit twice if the first write partially succeeded; the write queue (P3) is the safe shape.
- **Marking `ChoiceView` text as Tagalog.** `ChoiceExercise` has no direction flag; guessing by script would mislabel English prompts.
- **Component test harness (RNTL/jest).** New dependency and `docs/TESTING.md` states the trade-off; pure modules + device checks instead.
- **Moving the 30 s tick out of the provider entirely.** Hearts regen and streak display need a re-render; keep the tick, only stop it from re-reducing.

---

## 4. Commands run

| Command | Result |
|---|---|
| `git log --oneline -12` | head `7db8d63`; mobile commits `3f4192e` (split-content loader) and `4bab7fe` |
| `pnpm --filter @aral/mobile typecheck` | clean |
| `pnpm --filter @aral/mobile test` | 8 files, 182 passed / 3 failed — all three in `image-size-security.test.ts` (`spawnSync … ETIMEDOUT`, subprocess deadline on this host); 21.9 s |
| `node -e` over `packages/content/dist/web/bootstrap.json` + index | version 8, 2,850 units / 11,397 lessons; per tier foundation 900, everyday 850, conversational 800, mastery 300; 154 distinct tips; max 5 lessons per unit; index file 1,845,219 bytes; 2,919 files in `dist/web` |
| `grep withTransactionAsync/withTransactionSync` in `expo-sqlite@15.2.14/build/SQLiteDatabase.js` | both issue `BEGIN` on the same connection (lines 92-102, 214-224); exclusive variant opens a new connection (458-465) |
| `cat expo-av/plugin/build/withAV.js` | adds `NSMicrophoneUsageDescription` and `RECORD_AUDIO` only when the plugin is listed; it is not listed in `app.json` |
| `ls apps/mobile/node_modules` | `expo-splash-screen` absent (pnpm isolation) → legacy `splash` key required |
| `grep accessibilityLanguage|Animated|reduceMotion apps/mobile` | no matches |
| `grep kvSetAsync apps/mobile` | defined in `storage.ts:65`, no callers |
| `grep 'disabled' react-native/…/Pressable.js` | `disabled` prop is merged into `accessibilityState` (lines 209-215) |

---

## 5. Device-check checklist (no device on this host — every item below must be confirmed on hardware)

Content and storage
- [ ] Publish course v+1 on the API; launch online; answer exercises and background/resume during the download; restart; open 5 random units in each tier — no "Downloaded content is incomplete."
- [ ] Repeat with the app killed mid-download; relaunch selects the previous version; `content_files` for the partial version is pruned (inspect `aral.db` via `adb pull` / Xcode container).
- [ ] Throttled 3G: one bundle request per launch (API log), no 15 s abort; "New lessons ready — restart" notice after success; no notice offline.
- [ ] Airplane mode on first launch: map, a Foundations lesson, phrasebook and stats all work (OFF-01).
- [ ] Low-end Android (2 GB): memory during the download + split does not trigger an OOM kill (Android Studio profiler or `adb shell dumpsys meminfo`).

Progress and sync
- [ ] Complete a lesson and force-kill within 1 s → relaunch shows 1 pending change, then synced; server `/me` shows the completion once.
- [ ] Log out/in as another account mid-sync: no cross-account events (existing tests cover logic; confirm UI banners).
- [ ] Pull-to-refresh triggers exactly one `/sync`.

Performance (Perf Monitor / Flipper-less: `adb shell dumpsys gfxinfo`)
- [ ] Cold start to first map paint on a low-end Android; first map open blocks touches for how long (index parse)?
- [ ] Scroll Foundations (900 units) at JS FPS ≥ 50; no visible hitch at the 30 s tick.
- [ ] Type a 3-letter search, clear, type again: second search starts instantly.
- [ ] "Jump to current unit" lands on unit 400+ without a blank region.

Lesson player
- [ ] Feedback sheet slides in; with Reduce Motion (iOS) / Remove animations (Android) it appears without motion.
- [ ] Fill-blank with keyboard up: sheet and Check remain reachable on a 5.4" phone.
- [ ] Combo badge at the 3rd consecutive correct; hearts chip pulses on a miss; last match pair shows ✓ before advancing.
- [ ] Completion breakdown sums to the XP the server credits (compare `/me` after sync; quest reward line appears when a quest completes).
- [ ] Exactly one `lesson_completed` event per session in the API log, including after backgrounding on the completion screen.

Accessibility
- [ ] VoiceOver: header chips read "4 of 5 hearts", "3-day streak", "1,250 XP"; icon buttons announce as buttons; track chips announce "selected"/"locked".
- [ ] VoiceOver: Tagalog text on Taps prompt, word bank, match left column, fill-blank sentence, phrasebook lemma uses the Filipino voice.
- [ ] TalkBack: same roles/states (language marking is expected to be ignored).
- [ ] Accessibility Inspector / Layout bounds: every control ≥ 44×44 pt.
- [ ] Largest dynamic type: header wraps, chips wrap, no clipped buttons on map/lesson/completion.
- [ ] Feedback result is announced on arrival; focus moves to the sheet.

Platform
- [ ] `npx expo config --type introspect` shows icon, splash, adaptive icon, blocked `RECORD_AUDIO`, `ITSAppUsesNonExemptEncryption`.
- [ ] EAS `preview` build installs on Android and iOS (internal distribution); `production` build uploads; **no ITMS-90683 mail** — if received, switch `microphonePermission` to a string.
- [ ] Play Console permissions list shows no microphone; App Store privacy answers need no microphone entry.
- [ ] System dark mode toggles the app without restart; manual toggle persists across relaunch.
- [ ] Home-indicator devices: footer buttons on map/words/stats are above the indicator.
