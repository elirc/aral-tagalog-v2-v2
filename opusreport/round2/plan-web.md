# Web lane — round 2: adversarial findings and implementation plan

Scope: `apps/web/**`, `packages/ui/**`. Branch `improve/round-2` @ `7db8d63`. Reviewer: read-only; every
claim below was checked against the files on disk (line numbers are from that commit) or a command in §4.
Baseline: `pnpm --filter @aral/web test` 15/15 pass; `typecheck` exit 0; `packages/content/dist` and
`packages/ui/dist` are present; a production build from 2026-09-11 exists in `apps/web/.next` and its
route sizes match the table in `docs/PERFORMANCE.md` (page 407 KB, lesson 409 KB, 343 KB shared floor).

Severity: **H** = ships a defect real users hit (WCAG AA failure on primary UI, focus loss, wrong number on
screen); **M** = degrades a common flow or a documented promise; **L** = debt / polish. Confidence is how
sure I am the evidence proves the failure, not how important it is.

---

## 1. Findings (ranked)

| # | Sev | Conf | Area | Evidence | Failure scenario |
|---|-----|------|------|----------|------------------|
| F1 | H | high | a11y/contrast | `globals.css:23-26` `a { color: var(--accent) }`, `:975` `.text-button`, `:879` `.placement-toggle:hover`; token `accent: #1cb0f6` (`packages/ui/src/index.ts:57`) | Every text link in light theme ("create a free account", "Log in", "Create an account", "Clear filters", "Log in to save your progress") is **2.44:1** on white, 2.28:1 on the body background. AA needs 4.5:1. Dark theme passes (6.2:1). `index.ts` documents `primaryFill`/`textMuted` ratios only; `accent` was never checked as a text colour. |
| F2 | H | high | a11y/contrast | `--primary-dark` (`#4a8f00`) as text: `.primary-nav a[aria-current]` `:967` (14 px bold on `--primary-soft`), `.hero-kicker` `:575` (12 px), `.levelup` `:758`, `.completion-goal.met` `:769`, `.goal-preset.active` `:447-452`, `.tier-1` `:523`. `index.ts:54` comments "green as TEXT/accent on light surfaces" | **4.02:1** on white, **3.67:1** on `--primary-soft`. The current-page nav tab, the hero kicker and the level-up line all fail AA in light theme; the nav tab also fails in dark (4.08:1 on `#223b10`). The token's own comment is wrong. |
| F3 | H | high | a11y/contrast | `--warning-text` (`#a97e00`): header `⚡ XP` `Header.tsx:30`, `.quest-xp` `:823` (12 px), `.unit-done-tag` `:628`, `.tier-done-tag` `:848`, `.combo-badge` `:946` on `--accent-soft`. `index.ts:60` says "readable as TEXT on white" | **3.70:1** on white, 3.46:1 on body bg, **3.35:1** for the combo badge. All fail AA at 12–17 px. Dark passes (8.8:1). |
| F4 | M | high | a11y/contrast | `.hearts { color: var(--heart) }` `:267` (Header.tsx:32, LessonPlayer.tsx:331); `.audio-btn` white on `--accent` `:332-340` with the text label "🔊 Play" (TapsView.tsx:119-124) | Hearts count **3.30:1** in light (17 px bold is not "large"). The listen exercise's only control reads "Play" at **2.44:1** on both themes. Emoji-only audio buttons (`.word-audio`) are exempt. |
| F5 | H | high | a11y/keyboard | `TapsView.tsx:172` `disabled={disabled \|\| picked.includes(i)}`; `ArrangeView.tsx:238` same; `MatchView.tsx:290` `disabled={matched.has(left)}`, `:302` `disabled={!selectedLeft \|\| matched…}` | Activating a bank chip with Enter/Space makes that button `disabled`; browsers drop focus to `<body>`. Keyboard and screen-reader users lose their place on **every** word tap, and in match-pairs after every correct pair *and* after every wrong pick (all right-hand buttons disable when `selectedLeft` resets). The Enter-to-check flow then works only by accident (focus is on body). |
| F6 | M | high | a11y/live regions | `LessonPlayer.tsx:365-369` `.player-footer` has `aria-live="polite"` and contains the Check/Continue **button**; `:339-344` `.combo-badge` is `role="status" aria-live="polite"`; `MatchView.tsx:279-281` a third region | One correct answer from combo ≥3 fires two announcements at once: "Nice! Combo bonus +1 XP Continue" and "Combo ×3 · +1 XP each". The button label is read as part of the result. Match-pairs adds a third region. |
| F7 | M | high | a11y/course map | `page.tsx:363-365` glyphs `★ ▶ 🔒 ○` in `.lesson-dot` are not `aria-hidden` and carry no text alternative; locked rows render no button | Screen reader hears "black star Greetings" / "black right-pointing pointer" / "lock"; state (done / up next / locked / open) is never named. |
| F8 | M | high | a11y/focus | `globals.css:658` `.search-input:focus { outline: none; border-color: var(--accent) }` overrides the global `:focus-visible` ring `:961` | Both search fields (`page.tsx:267`, `words/page.tsx:47`) replace a 3 px ring with a 2 px border at **2.44:1** — below the 3:1 non-text minimum (WCAG 1.4.11 / 2.4.11). |
| F9 | M | high | UX/a11y | `LessonPlayer.tsx:318-320` quit is `<Link aria-label="quit lesson">✕` with `style={{fontSize:22}}`, no sizing rule, no confirmation | Hit target ≈22×26 px (rest of the app enforces 44 px). One mis-tap at the top-left corner abandons the session; `hearts_lost` events already emitted stay (correct), but the learner gets no chance to keep going. |
| F10 | M | med | a11y/focus | `LessonPlayer.tsx:86-89` on advance focuses `.exercise-card` (`div tabIndex=-1`, no accessible name) | After Continue, focus lands on an unnamed group; VoiceOver/NVDA announce nothing useful; the new prompt is not read until the user arrows. |
| F11 | M | high | UX/keyboard | `LessonPlayer.tsx:181-182` Enter handler bails when `target.closest("button, a, input, …")` | After clicking or number-keying a choice, focus is on that option button; Enter re-activates the option instead of checking. "Enter to check" only works when focus is on nothing. Mouse+keyboard users must Tab to Check. |
| F12 | M | high | UX/layout | `.player-footer` `:351-358` is in flow below the card; `.combo-badge` `:339` is conditionally rendered above the card | On a 320–390 px phone a dialogue or long taps exercise pushes Check below the fold. When the combo starts (3rd correct) or breaks, a ~30 px row appears/disappears above the card and the whole exercise jumps. |
| F13 | M | high | correctness/UX | `LessonPlayer.tsx:93-146` completion summary is built in a `useEffect`; `:208` first paint shows `summary?.xp ?? lessonXp(lesson, perfect)` | The completion screen paints "+15 XP" then repaints "+20 XP" one frame later whenever the combo earned anything; also no accuracy/mistake breakdown. The single-event guarantee holds (`completionSent` ref + discrete-event flush) — the bug is the visible number change, not a double event. |
| F14 | M | high | perf | `page.tsx:255-259` `UnitList` filter calls `matchesSearch` per unit per keystroke: `normalizeSearch` (NFD + two regexes) over title, description, number and every lesson title, for 800–900 units; no `useDeferredValue`; memo deps include `done` (a new `Set` on every progress recompute) | Typing in the course search runs ~5,000 normalisations synchronously per keystroke on the main thread; on a low-end phone that is a visible stutter. The filter also reruns every 30 s while idle (see F15). |
| F15 | L | high | perf | `progress.tsx:77,86-89` `tick` re-derives `progress` every 30 s → new `completedLessonIds` array → `page.tsx:40-58` memos (`playableLessonIds`, `tierStatuses`, `findNextLesson`, `done`) recompute; `isTierUnlocked` (`tiers.ts:59-63`) materialises the previous tier's 3,597 ids | A few ms of wasted work every 30 s on the course map; not a hot spot, but every memo on this page is keyed on an array that changes identity without changing content. |
| F16 | M | high | correctness | `api.ts:29-31` builds `ApiError` from status+message and drops headers; `AuthForm.tsx:118-119` hard-codes "wait a minute"; `progress.tsx:171-172` a 429 becomes `syncStatus="error"`, and `:218-231` retries on every `focus`/`visibilitychange`/`online` plus every 30 s | `@fastify/rate-limit` sends `retry-after` (seconds) on every 429 (`node_modules/@fastify/rate-limit/index.js:317`). The client ignores it: the login form lies about the wait, and a throttled tab re-hits `/sync` on every tab switch. On a split-origin API the header is not even readable (`apps/api/src/app.ts:31` registers CORS without `exposedHeaders`) — outside this lane, but the client must degrade. |
| F17 | M | high | security | `next.config.mjs:24-43` no CSP; `progress-storage.ts:4,102` access+refresh tokens in `localStorage["aral.auth"]`; `layout.tsx:42` inline theme script (constant string — safe); 58 inline `style={{}}` attributes across 13 files | Any XSS exfiltrates a long-lived refresh-token family. **A hash-only `script-src` cannot work**: the prebuilt `.next/server/app/index.html` contains 7+ `<script>self.__next_f.push(…)</script>` flight scripts whose content varies per route and build. Only a nonce (middleware → every route becomes dynamically rendered, losing the static HTML) or `'unsafe-inline'` for `script-src` is possible. Decision in P10. |
| F18 | L | high | UX/CLS | `Header.tsx:15` returns a logo-only header until `ready`; `AuthForm.tsx:128` auth pages render no `Header` | The 44 px nav row and the stats chips pop in after hydration on every load (layout shift). `/login` and `/register` have no way back to the course except the browser. |
| F19 | L | high | a11y/contrast | `.achievement.locked { opacity: .6 }` `:508`; `.tier.locked .tier-head { opacity: .65 }` `:853` | `.ach-desc` (how to earn the badge) blends to **2.78:1**; locked tier description **2.98:1**. These are informational text, not disabled controls. |
| F20 | L | high | CSS debt | Dead: `.icon-link` `:130-134`, `.btn-danger` `:184-187`, `.unit-progress`+`.count` `:211-222`, `.nav-link` `:554-559`, `.word-letter` `:659-665` — zero literal occurrences in any TSX (script over 193 classes; `tier-1/2/3`, `lvl1..3`, `correct/wrong/neutral` are dynamic and alive). Shadowed: the first `prefers-reduced-motion` block `:735-740` is fully overridden by the `!important` global at `:1007`. Duplicates: `body` (`:15`,`:957`), `.unit-card` (`:194`,`:587`), `.big-emoji` (`:371`,`:729`), `.form` (`:372`,`:985`), the chip rule split across `:287` and `:295`. Hard-coded colour: `.cal-cell.lvl1/2` `:467-468,:539-540`, `.tier-1/2/3` `:523-525,:536-538`, `rgba(88,167,0)` glow `:731-733` (= `--primary`), `#fff` ×8, `UNIT_COLORS` `page.tsx:27`. No spacing / type / radius / motion scale — literal px everywhere (radius 6/10/12/14/16, font 9–56 px); `packages/ui` exports `spacing`, `radii`, `font` but `generate-css.ts` emits colours only. | No single failure; it is why every new rule invents its own numbers and why F1–F4 went unnoticed. |
| F21 | L | med | UX/a11y | `words/page.tsx:46-48` visible label "Find a word or phrase" vs `aria-label="Search words"` (label-in-name mismatch); `stats/page.tsx:73` `<Skeleton label="">` → an empty `role="status"`; `error.tsx:154` "Your progress is saved locally — nothing is lost" is unconditional (false when `storageError`); `Header.tsx:43-50` pending-sync count exposed only via `title` | Speech-input users saying "click Find a word" fail; empty status region; a false reassurance in exactly the case it matters. |
| F22 | L | high | perf | No idle prefetch (WEB-17). `content-loader.ts:106` evicts **FIFO** (`Map` insertion order), not LRU | The next unit always costs a round trip at the moment the learner taps "Next lesson". FIFO eviction is harmless for a running session (the player holds its `Lesson` object). |

Checked and **not** found to be defects (evidence in §3 "rejected as speculative"): double completion,
hydration mismatches, cross-tab sync races, storage-quota handling, the `useCourseIndex` store.

---

## 2. Implementation plan

### Constraints (state these in the PR)

- Stack unchanged: Next 15 App Router, React 19, plain CSS + `@aral/ui` tokens, vitest. No CSS framework,
  animation library, icon pack or state library.
- Every route stays under the initial-JS budget in `scripts/verify-vercel-build.mjs`. Current worst route is
  409 KB against 640 KB; the shared framework floor is 343 KB. **Lower the budget to 512 KB** in that script
  as part of this round (headroom ~100 KB; the work below adds well under 10 KB).
- No CSS class used by a page is removed or renamed (restyle and add freely). Only the five provably dead
  rules in F20 are deleted.
- `/sync` stays the only write path; `UserProgress` is never mutated; lesson content is frozen at entry
  (`LessonContent.entry` + `startSession` initialiser); exactly one `lesson_completed` per session.
- Light + dark themes, keyboard access, 320 px layouts and `prefers-reduced-motion` preserved for every change.
- No component-test harness (TESTING.md). Logic goes in plain modules with vitest; rendering is checked by
  hand and the steps recorded in the PR.
- Page metadata stays in the per-segment `layout.tsx` server files.
- Order matters: P1 before P2 (P2 consumes the new tokens); P2 before P3–P9 (they use the new classes).
  P10–P12 are independent. Run the production build **once**, at the end (≈7 min).

### P1 — Fix the text-colour tokens and make contrast a test (`packages/ui`)  [F1 F2 F3 F4 F19]

Files: `packages/ui/src/index.ts`, `packages/ui/src/contrast.ts` (new), `packages/ui/src/contrast.test.ts`
(new), `packages/ui/package.json` (add `vitest` devDep + `"test": "vitest run"`; turbo's `test` task picks
it up), `packages/ui/scripts/generate-css.ts`.

1. Add tokens (light / dark), all verified ≥ 4.5:1 by the script in §4:
   - `accentText`: `#0a72a8` / `#6fc7f0` — links, `.text-button`, `.placement-toggle:hover`, `.tier-2` text.
   - `accentFill`: `#0a72a8` / `#0a72a8` — background under white text (`.audio-btn`, `.word-audio`).
     `accent` stays for borders, rings, decorative fills.
   - `primaryText`: `#3d7a00` / `#6abe1e` — every current `--primary-dark`-as-text use (F2 list). Keep
     `primaryDark` for borders/fills; **fix its comment** (it is 4.02:1 on white).
   - `warningText`: change light to `#8a6d00` (4.92:1 white, 4.45:1 on accent-soft — move `.combo-badge`
     to `--primary-soft`/`--primary-text` instead so it is not borderline). Dark unchanged.
   - `warningSoft`: `#fff2c9` / `#45380c` (replaces `.tier-3` hex).
   - `heartText`: `#d42020` / `#ff4b4b` — `.hearts` count text. `heart` stays for the icon/fill.
2. `contrast.ts`: pure `relativeLuminance(hex)`, `contrastRatio(a, b)`, `blend(fg, bg, alpha)`.
   `contrast.test.ts`: a table of **every** text-on-surface pair the CSS uses (accentText/bg, accentText/
   accentSoft, primaryText/bg, primaryText/primarySoft, warningText/bg, warningText/bgMuted, heartText/bg,
   white/primaryFill, white/accentFill, textMuted/bg, textMuted/bgMuted, text/bg) asserted ≥ 4.5 in **both**
   palettes; non-text pairs (accent/bg for focus rings, borderStrong/bg) ≥ 3.0. Also assert the palettes share
   the same keys (already typed, but the test documents it).
3. `generate-css.ts`: also emit `--space-1…` from `spacing` (`xs sm md lg xl` → `--space-xs` …),
   `--radius-sm/md/lg/pill` from `radii`, `--font-sm/md/lg/xl` from `font`, and `--font-family`. These are
   theme-independent; emit them once under `:root`. Update the header comment in `globals.css:1-2`.

Acceptance: `pnpm --filter @aral/ui test` passes with the new table; `pnpm --filter @aral/ui build` emits the
new variables; `tokens.css` contains `--accent-text`, `--primary-text`, `--heart-text`, `--warning-soft`,
`--space-md`, `--radius-lg`. Manual: screenshot light+dark of `/`, `/stats`, `/words`, a lesson feedback
state; run the browser's accessibility contrast checker on the nav tab, a link, the XP chip, hearts.
Risk: none functional; rollback = revert the token file. Verification: `pnpm --filter @aral/ui build|test|typecheck`.

### P2 — Turn `globals.css` into a design system  [F20 F8 F19 F12(slot) F17(inline styles)]

Files: `apps/web/src/app/globals.css`, every TSX with `style={{}}` (list in §4), `apps/web/src/lib/css-hygiene.test.ts` (new).

1. Reorganise into numbered sections with a table of contents comment: 1 tokens (web-only: `--shadow-1/2`,
   `--dur-fast: 120ms`, `--dur-base: 220ms`, `--ease: cubic-bezier(.2,.8,.3,1)`, `--ring: 3px solid var(--accent)`,
   `--unit-1…6` for the badge palette, `--tap: 44px`), 2 reset/base (one `body`, one `button`, one `select`,
   one `:focus-visible`), 3 layout (`.container`, `.sr-only`, `.skip-link`), 4 primitives (`.btn*`, `.card`,
   `.input` (new, applied to `.form input`, `.blank-input`, `.search-input` via shared declarations), `.chip`
   (new base for `.choice-btn/.word-chip/.pair-btn`), `.badge` (new: level chip, tier badges, done tags)),
   5 header/nav, 6 course map, 7 player, 8 exercises, 9 stats, 10 phrasebook, 11 auth/completion,
   12 motion + reduced motion (single block), 13 responsive.
2. Replace literal px with the emitted tokens where a scale value exists (16 → `var(--space-md)`, radius
   12/16/999 → `--radius-md/lg/pill`, 14/17/22 px → `--font-sm/md/lg`). Sizes not on the scale (12, 13, 15,
   19, 26 px) become web-only `--font-xs/--font-2xs/--font-title` tokens in section 1 — do not scatter new literals.
3. Delete the five dead rules and the shadowed reduced-motion block; merge the duplicate selectors; keep the
   final `!important` reduced-motion rule (it is the one that works) but move it into section 12.
4. Remove hard-coded colour: `.cal-cell.lvl1/2` → `color-mix(in srgb, var(--primary) 30% | 60%, var(--bg))`
   (declare `background: var(--primary-soft)` first as the fallback); `.tier-1/2/3` → `--primary-soft/--primary-text`,
   `--accent-soft/--accent-text`, `--warning-soft/--warning-text` and drop the four dark overrides; glow →
   `color-mix(in srgb, var(--primary) 50%, transparent)`; `#fff` → `var(--bg)` only where the surface is the
   page (`--on-fill: #ffffff` token for white-on-fill text, added in P1 as `onFill`).
5. Focus: remove `.search-input:focus { outline: none }`; the global `:focus-visible` ring applies. Add
   `.chip:focus-visible`/`.btn:focus-visible` offsets so the ring is not clipped by `overflow: hidden` cards.
6. Locked states: replace `opacity` on `.achievement.locked` and `.tier.locked .tier-head` with
   `color: var(--text-muted)` + greyscale on the emoji only.
7. Move the 58 inline styles to classes. Allowed to remain as `style`: computed geometry only (progress
   `width`, ring `stroke-dasharray`, the unit badge `background: var(--unit-n)` via a class instead). Target:
   `grep -c 'style={{'` ≤ 6 across `apps/web/src` (page.tsx ring, stats rings/bars).
8. `css-hygiene.test.ts` (plain module, node fs): (a) every `.class` selector in `globals.css` occurs literally
   in some `apps/web/src/**/*.tsx` — an allowlist for the dynamic families (`tier-\d`, `lvl\d`, `correct|wrong|neutral`,
   `c\d` badges); (b) no `#[0-9a-f]{3,8}` outside comments; (c) exactly one `prefers-reduced-motion` block;
   (d) no `outline: none` except on `main:focus`. This is the "provable dead-rule removal" and it stays as a guard.

Acceptance: test (8) green; no class renamed (diff shows only additions/deletions of the F20 list); light and
dark screenshots of all six routes unchanged in layout except the intended fixes. Manual: 320 px and 390 px
widths, keyboard Tab through `/`, `/words`, `/stats`, `/login` and a lesson — ring visible on every stop.
Risk: visual regressions from token substitution → compare screenshots before/after; rollback per section.
Verification: `pnpm --filter @aral/web test|typecheck`.

### P3 — Lesson player: feedback sheet, single event path, hearts, combo, quit, focus  [F5 F6 F9 F10 F11 F12 F13]

Files: `apps/web/src/components/LessonPlayer.tsx`, `apps/web/src/lib/lesson-summary.ts` (new) + test,
`apps/web/src/lib/lesson-keys.ts` (new) + test, `globals.css` (section 7).

1. `lesson-summary.ts`: `buildCompletion(session, progress, units, practice, now, tz)` returns
   `{ event: ProgressEvent, summary: CompletionSummary }` — the code now in the effect, plus `mistakes`,
   `answered` and `accuracy` (distinct solved / (solved + mistakes)). Pure; takes `newEventId` as a parameter.
   Test with a 3-exercise synthetic lesson: xp for practice vs first run, `comboXp` 0 on practice, `perfect`,
   `newlyUnlocked` contains `first_lesson` (or whatever the first achievement id is) on an empty progress,
   `questsCompleted` empty on an empty day, `accuracy` 1 with no mistakes and 0.5 with 3 mistakes over 3 solved,
   `missedExerciseIds`/`masteredExerciseIds` `undefined` when empty.
2. In `LessonPlayer`: call `buildCompletion` **synchronously** inside `advance()` and `completeMatch()` when
   `next.done` and `!completionSent.current`; set `completionSent.current = true`, `setSummary`, `addEvents`.
   Delete the completion `useEffect`. Keep the `session.done` render branch reading only `summary` (no fallback
   arithmetic). Acceptance: exactly one `lesson_completed` in `localStorage` after a lesson, after Continue-mashing,
   after a match-pairs finish, and after React StrictMode dev double-invocation; the XP number never changes
   after first paint.
3. Feedback sheet: `.player-footer` → `position: sticky; bottom: 0; padding-bottom: max(16px, env(safe-area-inset-bottom))`,
   `background: var(--bg)`, top border; `.player-footer.correct/.wrong` keep their tints. Contents: result
   line, canonical answer `<span lang="fil">` when the answer is Tagalog (listen, fill_blank, dialogue, arrange,
   taps `base_to_target`; omit `lang` for choice — `ChoiceExercise` has no direction field), then the button.
   Remove `aria-live` from the footer; add one `<p className="sr-only" role="status">` in `LessonPlayer` whose
   text is set on check: "Correct." / "Correct. Combo 4." / "Not quite. Correct answer: …". `.combo-badge`
   gets `aria-hidden`. `MatchView` keeps its own region (it is the only live text while mounted).
4. Combo slot: always render `<div className="combo-slot">` (`min-height: 32px`); badge scales in with
   `--dur-base` (reduced-motion → none). Progress bar: add `aria-valuetext={`${solved} of ${total} exercises`}`.
5. Hearts pulse: `lesson-keys.ts` exports `heartsChangeKey(prev, next)` (returns an incrementing key only when
   `next < prev`) — trivial but tested; `.hearts.lost { animation: heart-pulse var(--dur-base) }` keyed so it
   restarts per loss; `aria-label` unchanged.
6. Enter semantics: `lesson-keys.ts` also exports `enterAction(target: {tag, ariaPressed, insideCard, isFormField}, phase, hasAnswer)`
   → `"check" | "continue" | "native" | "none"`. Rules: form fields → native; feedback → continue (unless
   target is a button/link → native); a `button[aria-pressed="true"]` inside `.exercise-card` with a staged
   answer → **check** (Enter on an already-selected option confirms it); other buttons/links → native;
   otherwise check when an answer is staged. Test the matrix. `keyHandler` calls it.
7. Focus on advance: `.exercise-card` gets `role="group"` and `aria-label={`Exercise ${session.solved + 1} of ${total}`}`
   so focusing it announces something meaningful; keep `tabIndex={-1}`.
8. Quit: a `<button className="player-quit">` (44×44) opening an inline `role="alertdialog"` ("Quit this lesson?
   Progress in this lesson is lost; hearts you already lost stay lost.") with "Keep going" (focused) and
   "Quit" (`router.push("/")`); Escape = keep going. Skip the dialog when `solved === 0 && mistakes === 0`.
   Restore focus to the quit button on cancel.
9. Chip focus retention (in the views, but part of this item): `TapsView`/`ArrangeView` bank chips use
   `aria-disabled={used}` + `.used` (existing `pointer-events: none`) and an early return in `onClick`; the
   Check/Continue-phase `disabled` stays. `MatchView`: matched buttons `aria-disabled`; right column never
   `disabled` — clicking with no left selected sets the status to "Pick a Tagalog word first". Acceptance: Tab
   position never resets to the document start during an exercise.

Manual checks (record in PR): keyboard-only lesson of each type at 390 px; Enter on a selected choice checks;
Enter in the fill-blank input checks; Continue via Enter; NVDA announces one line per answer; sticky footer
visible on a 5-line dialogue at 320×568; hearts pulse once per loss and not on regen; quit dialog Escape/Tab
order; StrictMode dev run shows one event. Risk: the event path moves from effect to handlers — the test in
(1) plus the manual StrictMode check cover it; rollback = revert `LessonPlayer.tsx`.
Verification: `pnpm --filter @aral/web test|typecheck`.

### P4 — Exercise-view polish and `lang="fil"` coverage  [F5 F12 + language marking]

Files: `exercises/ArrangeView.tsx`, `DialogueView.tsx`, `FillBlankView.tsx`, `ChoiceView.tsx`, `TapsView.tsx`, `globals.css` §8.

- `ArrangeView`: tokens are the Tagalog answer's words (`types.ts:148-152`, prompt is the English meaning) →
  `lang="fil"` on bank and strip chips. `DialogueView`: `lang="fil"` on `.dialogue-text`, option chips and the
  free-text `<input>` (mobile keyboards switch layout). `FillBlankView`: `lang="fil"` on the sentence span, the
  option chips and the input. `ChoiceView`: no direction field on the type — leave unmarked, add a comment
  saying why (content lane can add `direction` later).
- Chip press feedback without layout jumps: the existing `:active` rule already compensates height
  (`border-bottom 4→2 + margin 2`); keep it, but add `transform: scale(.98)` and a `--dur-fast` background
  change, and make `.word-chip.used` keep its box (already `opacity`) so the bank never reflows. Answer strip:
  `min-height` scales with the chip height token, not a literal 54 px.
- Match-pair states: `.pair-btn.selected` (accent), `.pair-btn.wrong` (danger, `--dur-base` shake, reduced-motion
  → colour only), `.pair-btn.matched` (primary-soft + check mark via `::after`, `aria-disabled`).
- Choice keyboard hints: `.kbd` already exists; also hide it when `disabled` is set (feedback phase) to reduce
  noise, and give the choice list `role="group" aria-label="Choose one answer; press 1–4"` (hint text for SR
  users who cannot see the chips).

Manual: each view in both themes at 320 px; a screen reader switches voice on Tagalog chips (VoiceOver on
macOS/iOS shows the change most clearly). Risk: minimal. Verification: `test|typecheck`.

### P5 — Honest 429 handling (WEB-12)  [F16]

Files: `apps/web/src/lib/retry-after.ts` (new) + test, `apps/web/src/lib/api.ts`, `apps/web/src/lib/api.test.ts`,
`apps/web/src/components/AuthForm.tsx`, `apps/web/src/lib/progress.tsx`, `apps/web/src/components/Header.tsx`.

1. `retry-after.ts`: `MAX_RETRY_AFTER_SECONDS = 300` (comment: a hostile proxy must not disable the form for an hour),
   `parseRetryAfter(header: string | null, now = Date.now()): number | undefined` — delta-seconds or HTTP-date,
   clamped to `[1, 300]`, `undefined` for absent/empty/`abc`/negative/non-finite; `1e9` → 300; a past date → 1.
   `formatWait(seconds)` → "about a minute" / "45 s" / "2 min". Tests for every case in the story plus a date
   exactly at `now`.
2. `ApiError` gains `retryAfterSeconds?: number`; `request()` sets it on 429 and 503 from `res.headers.get("retry-after")`.
   `api.test.ts`: a 429 `Response` with `retry-after: 30` → `retryAfterSeconds === 30`; without the header → `undefined`.
3. `AuthForm`: on 429 set `retryUntil = now + seconds*1000` (or `undefined`); a single `setInterval` (cleared on
   unmount/success) drives `remaining`; submit `disabled` while `remaining > 0` with the accessible name
   `Log in (wait ${remaining} s)`; the `role="alert"` error is set **once** ("Too many attempts. Try again in
   about a minute.") and does not tick — the ticking number lives in a non-live span. No header → today's wording.
4. Sync: `progress.tsx` adds `retryAtRef`; in the catch, if `error instanceof ApiError && error.status === 429`,
   set `retryAtRef.current = Date.now() + (error.retryAfterSeconds ?? 60) * 1000` and `syncStatus = "throttled"`
   (`SyncStatus` union extended; `ProgressContextValue` gains `syncRetryAt: number | null`). The retry effect
   (`:218-231`) and the outbox effect (`:211-216`) skip while `Date.now() < retryAtRef.current`. Pure helper
   `shouldSync(now, retryAt)` in `retry-after.ts`, tested.
5. `Header`: `throttled` → "Sync paused for a moment — retrying automatically." with no per-second tick
   (the 30 s clock is enough). Retry button stays.
6. PR note (outside lane): a split-origin deployment needs `exposedHeaders: ["retry-after"]` in
   `apps/api/src/app.ts:31`; until then that configuration shows the generic wording — which is the designed fallback.

Manual: trip the auth limit against the local stack (11 posts in a minute), watch a real countdown; strip
the header in devtools (override) → generic copy; NVDA hears one announcement. Risk: none to data; rollback =
revert the four files. Verification: `test|typecheck`.

### P6 — Route-change announcement + focus (WEB-13)

Files: `apps/web/src/components/RouteAnnouncer.tsx` (new, client), `apps/web/src/lib/route-announce.ts` (new) + test, `apps/web/src/app/layout.tsx`.

- `route-announce.ts`: `announcementFor(prevPath, nextPath, title, siteName)` → `null` on first render or same
  path, else the title with the ` · Aral` suffix stripped ("Phrasebook", "Your stats", "Learn Tagalog" for `/`).
  Test: first render null; same path null; suffix stripped; empty title → path-based fallback ("Lesson").
- `RouteAnnouncer`: `usePathname()`; `useRef(prev)` initialised on mount; on change `requestAnimationFrame` →
  read `document.title`, set the region text, `document.getElementById("main-content")?.focus()`. One
  `<div className="sr-only" role="status" aria-live="polite">`. Mounted in `layout.tsx` inside `ProgressProvider`.
  Search-param-only changes never change `usePathname` → silent by construction. Lesson exercise transitions are
  component state → silent. The lesson page sets its own title later; the announcer reads "Lesson" — acceptable,
  say so in the PR.
- Add `apps/web/src/lib/site.ts` `SITE_NAME` export and use it in `layout.tsx` and the announcer (one source).

Manual (record): NVDA/VoiceOver: navigate `/ → /words → /stats → /login → /`; one announcement each, none on
load; Tab after navigation starts from the new main; change a phrasebook filter → silence; play a lesson → silence.
Risk: focus steal on the lesson route if the effect fired on param changes — it does not, but test navigating
completion → "Next lesson" (a real path change; focus to main is correct there). Verification: `test|typecheck`.

### P7 — Idle prefetch of the next unit (WEB-17)  [F22]

Files: `apps/web/src/lib/prefetch.ts` (new) + test, `apps/web/src/app/page.tsx`, `apps/web/src/components/LessonPlayer.tsx` (completion branch only).

- `prefetch.ts`: `schedulePrefetch(lessonId, deps)` with injected `{ load: (id) => Promise<unknown>, idle, cancelIdle, connection, attempted: Set<string> }`;
  returns a cancel function. Skips when `connection?.saveData` or `effectiveType ∈ {"slow-2g","2g"}`, when
  `attempted.has(lessonId)`, or when the loader already has the unit (expose `contentLoader.findLesson` → unit
  index + a cheap `hasUnit` check is private; instead rely on the loader's shared promise — a cached unit resolves
  without a request). Uses `requestIdleCallback({ timeout: 4000 })` with a `setTimeout(…, 1500)` fallback; errors swallowed.
  Reuses `loadLesson(next.lesson.id)` (public; shares the unit promise — this is why no second request happens).
  Tests with fake idle: one call per id; save-data → no call; failure swallowed and not retried; cancel before idle → no call.
- Call sites: course map after `next` is known and `ready`; completion screen (`next` known). Never inside a
  running session. `PERFORMANCE.md` paragraph: one domain-chosen payload, not bulk link prefetch (the reason
  bulk prefetch was removed still stands).

Manual: complete a unit's last lesson → exactly one `unit-*.json` request during idle; tap "Next lesson" → no
second request; enable data saver → none; offline → silent. Risk: none (FIFO eviction cannot hurt the running
session; the player holds its `Lesson`). Verification: `test|typecheck`.

### P8 — Course map: state text, search index, stable memo keys  [F7 F14 F15]

Files: `apps/web/src/app/page.tsx`, `apps/web/src/lib/unit-search.ts` (new) + test, `apps/web/src/lib/stable.ts` (new) + test.

- `unit-search.ts`: `buildUnitIndex(units, offset)` → `{ unit, index, haystack }[]` computed once per `units`
  (normalised with core's `normalizeSearch`), `filterUnits(index, query, filter, done)`. Tests: accent-insensitive
  match, unit-number match, completed/unfinished filter, empty query returns all. `UnitList` uses
  `useDeferredValue(query)` and the prebuilt haystack; the `done` dependency only affects the completed filter.
- `stable.ts`: `useStableArray(arr)` returns the previous reference when shallow-equal (test: same content →
  same ref; different → new). Apply to `progress.completedLessonIds` and `unlockedTierIds` in `CourseMapPage`
  so the 30 s tick stops invalidating `playableLessonIds`/`tierStatuses`/`findNextLesson`.
- Lesson rows: glyph `aria-hidden`, add `<span className="sr-only">` "Completed" / "Up next" / "Locked" / "Available".
  Locked rows: `title`-free, plain text "Locked" chip (`.badge`).
- `UNIT_COLORS` → `.unit-badge.c0…c5` using `--unit-1…6`; white numerals stay decorative (`aria-hidden`) —
  say so in the PR rather than pretending they pass.

Manual: type in the course search on a throttled CPU (4×) — no dropped keystrokes; filters and pagination
unchanged; NVDA reads lesson state. Verification: `test|typecheck`.

### P9 — Header at 320 px, auth pages, phrasebook and stats polish  [F18 F21 F19]

Files: `Header.tsx`, `AuthForm.tsx`, `words/page.tsx`, `stats/page.tsx`, `error.tsx`, `globals.css` §5/§9/§10.

- Header: render the nav row and placeholder chips during `!ready` (same DOM shape, `aria-busy`) so nothing
  shifts on hydration. ≤ 360 px: two-row grid (logo · toggle · auth / Lv · streak · XP · hearts), all targets
  ≥ 44 px tall, no horizontal scroll at 320 px. Pending-sync count gets sr-only text. Replace the
  `html { scroll-padding-top: 160px }` hack with a measured `--header-h` set on `.header` via CSS only (two
  values: with/without notices) — or keep and document; do not leave it unexplained.
- Auth pages: render `<Header hideAuth />` (new optional prop) above the form so the logo and theme toggle
  give a way back.
- Phrasebook: drop the conflicting `aria-label`; keep the visible `<label>`. Stats: remove the empty-label
  skeleton (one skeleton with three shapes), replace the 22 inline styles with classes (part of P2), locked
  achievement colours from P2. `error.tsx`: read `storageError` from `useProgress` (it is inside the provider)
  and say "Progress is saved on this device" only when it is.

Manual: 320 px screenshots light/dark of every route; Tab order in the header. Verification: `test|typecheck`.

### P10 — CSP, report-only, in scope; service worker, out of scope  [F17]

**Decision: ship `Content-Security-Policy-Report-Only` now, built in `next.config.mjs`; do not ship a
nonce; do not ship a service worker.**

Why report-only and why `script-src` keeps `'unsafe-inline'`: the App Router emits per-route inline flight
scripts (§1 F17 evidence), so a hash-only `script-src` blocks the app itself; a nonce requires middleware and
turns every HTML route dynamic (the static prerender the build currently produces is lost and each page view
becomes a function invocation on Vercel). That trade is a product/infra decision, not a web-lane one. Every
other directive is a free, low-risk win and is what actually limits token exfiltration paths: `connect-src`
and `img-src` restrict where an injected script can send `aral.auth`.

Files: `apps/web/csp.mjs` (new, pure builder), `apps/web/src/lib/csp.test.ts` (new; vitest imports `../../csp.mjs`),
`apps/web/next.config.mjs`.

- `buildCsp({ apiUrl, reportOnly })` → header name + value. Origins: `'self'` plus the origin of
  `NEXT_PUBLIC_API_URL` when it is absolute (build-time env; same-origin `/api` adds nothing). Policy:
  `default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:;
  font-src 'self'; media-src 'self' <api>; connect-src 'self' <api>; worker-src 'self'; object-src 'none';
  base-uri 'self'; form-action 'self'; frame-ancestors 'none'`. Tests: relative API → no extra origin; absolute →
  origin only (no path); `frame-ancestors 'none'` present; no `'unsafe-eval'`; header name flips with `reportOnly`.
- `next.config.mjs` `headers()` adds it for `/:path*` beside the existing headers. Keep `X-Frame-Options`.
- After P2 lands, `style-src 'unsafe-inline'` is still required (React sets `style` attributes for the remaining
  computed geometry, and Next injects inline styles for `loading` boundaries) — say so in the comment.
- Enforcement (`Content-Security-Policy`) is a **separate follow-up commit** after the manual walk below shows
  zero violations; add a `proxy-smoke.mjs` assertion at that point (outside this lane; note it).

Manual (record every route): open devtools console in a production build with `NEXT_PUBLIC_API_URL=/api` and
again with an absolute API URL; play audio, trigger TTS fallback, load a unit, sync, log in, log out, toggle
theme, reload — zero `Report Only` violations. Risk: none (report-only never blocks); rollback = remove the header.

Service worker (WEB-20) is **not** in scope: it needs a written offline promise, an LRU cap under origin quota,
a kill switch deployed before the first real worker, and the stale-hash-after-deploy problem gets worse under
a cache. None of that fits a round whose verification is one production build; the outbox already survives
offline, which is the behaviour learners actually depend on.

### P11 — WEB-09 exercise-view code splitting: measure, and expect to **not** ship

The lesson route chunk is 28,055 bytes; the six views occupy roughly offsets 8,054–16,093 inside it
(≈ 8–9 KB minified, uncompressed; §4). Splitting them saves ~2 % of a 409 KB route whose 343 KB floor is
React + the Next runtime, and it adds a network round trip per exercise type, a loading placeholder between
exercises, and a new chunk-load failure mode mid-session. The story's own plan says not to ship a split that
saves nothing.

Executable steps: (1) after the final build, record the lesson route bytes and the per-view sizes from the
chunk in `docs/PERFORMANCE.md` under a "considered" heading; (2) gate: implement only if the six views are
≥ 25 KB of the route. If the gate passes (it will not at today's sizes): `next/dynamic(() => import(...), { ssr: false, loading: () => <Skeleton bare label="" shapes={["exercise"]} /> })`
per view with the same props; preload the next type via `import()` of `session.queue[1]`'s exercise type
when an answer is checked (never awaited); wrap the switch in a small error boundary that renders
`ContentLoadError` with a retry that re-imports; verify one completion event.

### P12 — Docs and budget

- `scripts/verify-vercel-build.mjs`: `JS_BUDGET_BYTES = 512 * 1024` (comment: worst route 409 KB at round 2).
- `docs/TESTING.md`: rows for `contrast.test.ts` (ui), `css-hygiene.test.ts`, `lesson-summary.test.ts`,
  `lesson-keys.test.ts`, `retry-after.test.ts`, `route-announce.test.ts`, `prefetch.test.ts`, `unit-search.test.ts`,
  `stable.test.ts`, `csp.test.ts` — each with the "what it guards" sentence, in the file's existing style.
- `docs/PERFORMANCE.md`: prefetch paragraph; WEB-09 numbers; new budget.
- `docs/APP_IMPROVEMENTS.md`: add the manual checks from P3, P5, P6, P9 to "Preview checks".

### Final verification (once, at the end)

`pnpm --filter @aral/ui build && pnpm --filter @aral/ui test && pnpm --filter @aral/ui typecheck`,
`pnpm --filter @aral/web test && pnpm --filter @aral/web typecheck`, then **one**
`pnpm --filter @aral/web build` (≈ 7 min): it runs `prepare-content`, the trace finaliser and the budget
verifier — the only proof of the JS budget and of the metadata/CSP header output. Quote the per-route KB
lines from its output in the PR.

---

## 3. Considered and rejected

| Item | Why not |
|---|---|
| Nonce-based CSP via middleware (WEB-19 as written) | Forces dynamic rendering of every route (loses static HTML, adds a function invocation per page view on Vercel). Product/infra call; report-only with strict non-script directives first. |
| Hash-only `script-src` with the theme script | Impossible: Next's `self.__next_f.push` inline flight scripts vary per route/build (verified in `.next/server/app/index.html`). Hashes and `'unsafe-inline'` cannot be combined (a hash makes browsers ignore `'unsafe-inline'`). |
| Service worker / offline shell (WEB-20) | Needs a kill switch, an offline promise, LRU under quota, and a deploy story for stale hashed chunks; the outbox already covers offline progress. Wrong round. |
| IndexedDB outbox (WEB-21) | No evidence of quota pressure: an event is ~200 bytes, 5 MB ≈ 20 k events; the memory fallback + `storageError` path is tested. Also requires WEB-22 first. |
| BroadcastChannel + Web Locks (WEB-22) | `navigator.locks` is **already** used for sync (`progress.tsx:166-170`); auth changes propagate via `storage`; the refresh race is covered by the server grace window and `pnpm smoke`. No observed bug to fix. |
| Moving `Header` into the root layout | Would fix remounts and give auth pages a header, but changes the route skeleton shapes and needs a per-route "hide auth" mechanism; P9's `hideAuth` prop gets the user-visible benefit for less churn. Revisit if the header grows state. |
| Virtualised unit/word lists | Pagination (12 units / 40 words) already bounds the DOM; the cost is in search normalisation (P8), not rendering. |
| Per-tier index split | Right idea (PERFORMANCE.md already lists it) but needs `packages/core` unlock helpers to accept per-tier id lists — core lane. |
| i18n of UI strings (WEB-14), telemetry (WEB-15), password reset / account deletion (WEB-24/25), E2E in CI (WEB-23) | Scope: need API/infra work or a harness the repo has decided against. |
| Component-test harness | Documented decision in TESTING.md; every new behaviour here is expressible as a plain module test. |
| **Rejected as speculative (checked, no defect):** double completion | `completionSent` ref guards the effect; keydown/click are discrete events so React flushes `setPhase` before a second Enter can run `check()` with stale `phase`; `e.repeat` filtered. P3 still moves the event into the handler for the *display* bug, not for a duplicate. |
| Hydration mismatch | Every time-dependent render is gated on `ready` (false on the server); `ThemeToggle` renders a placeholder until mounted; `useCourseIndex` uses `useSyncExternalStore` with a null server snapshot. |
| Cross-tab races in `progress.tsx` | Single-flight + generation guard + `navigator.locks` + re-read of tokens inside the lock; `storage` listener resets on account change. Smoke covers the refresh race. |
| Storage quota | `ProgressStorage.write` catches, flips to memory, raises `storageError`; `ContentLoadError` blocks reload while unsynced events are memory-only. Covered by `progress-storage.test.ts`. |
| `useCourseIndex` store | Shared promise, non-sticky failure, retry counter, `indexError && !index` guard on both pages — a second subscriber recovers when the first retries. |
| Header `⟳ n` chip re-render cost, `QuestPanel` `Date.now()` in render | Cheap; not worth code. |

---

## 4. Commands run and what they showed

- `git log --oneline -12` — top `7db8d63`; branch `improve/round-2`, clean.
- `pnpm --filter @aral/web test` — 3 files, **15/15 pass** (site 2, api 4, progress-storage 9), 13.3 s.
- `pnpm --filter @aral/web typecheck` — exit 0.
- `ls packages/content/dist/web packages/ui/dist` — `bootstrap.json`, `index-13f426b6….json`, `tokens.css` present (build inputs exist).
- Node script over `globals.css` × `apps/web/src/**/*.tsx`: 193 class selectors; **no literal occurrence** for
  `icon-link, btn-danger, unit-progress, tier-1, tier-2, tier-3, nav-link, word-letter`; `tier-N` is built by
  template (`stats/page.tsx:456`) → alive; the other five are dead.
- `grep '#[0-9a-f]{3,6}' globals.css` — 18 hex literals (8 × `#fff`, cal-cell ×4, tier badges ×6);
  TSX hex: `layout.tsx:27-28` (theme-color, mirrors tokens), `page.tsx:27` `UNIT_COLORS`.
- `grep -c 'style={{'` — 58 across 13 files (stats 22, page 10, dialogue 3, …).
- Contrast script (`scratchpad/contrast.mjs`, WCAG relative luminance) — light: accent/bg **2.44**,
  primaryDark/bg **4.02**, primaryDark/primarySoft **3.67**, warningText/bg **3.70**, warningText/accentSoft
  **3.35**, heart/bg **3.30**, white/accent **2.44**, textMuted@0.6/bg **2.78**; documented pairs white/primaryFill
  4.86 and textMuted/bg 7.00 hold. Dark: primaryDark/primarySoft **4.08**, white/accent **2.44**; all others
  pass. Candidates: accentText `#0a72a8` 5.27 / 4.77 (accentSoft); primaryText `#3d7a00` 5.27 / 4.81;
  warningText `#8a6d00` 4.92 / 4.45; heartText `#d42020` 5.21; dark `#6fc7f0` 8.06, `#6abe1e` 6.53 / 5.29.
  `UNIT_COLORS` white numerals: 4.02, 2.44, 2.54, 2.18, 3.30, 2.52.
- `apps/web/.next` (build of 2026-09-11): `app-build-manifest.json` route sums — `/page` 407 KB, `/lesson/[lessonId]/page`
  409 KB, `/words` 397 KB, `/stats` 404 KB, shared floor 343 KB (two 169 KB framework chunks + 31 KB + 10 KB + 8 KB).
  `server/app/index.html`: 1 theme `<script>` + 7 `<script>self.__next_f.push(...)` inline scripts.
  Lesson route chunk `page-0a05db7ac7746dd9.js` = 28,055 bytes; marker strings for the six views sit at offsets
  8,054–16,093 (≈ 8 KB), player/completion text at 19,614–22,097.
- `sed -n 84,110p packages/core/src/content-loader.ts` — `loadUnit` is private, shares promises, deletes on
  failure, evicts FIFO at >20; `loadLesson(id)` is the public path (P7 reuses it).
- `grep retry-after node_modules/@fastify/rate-limit/index.js` — header added by default (`:317`) as TTL seconds.
- `sed -n 25,70p apps/api/src/app.ts` — CORS registered with `origin` only (no `exposedHeaders`); error handler
  returns `{ error: err.message }` for 429.
- `sed -n 735,741p; sed -n 1007p globals.css` — the specific reduced-motion block and the global `!important`
  block that shadows it.
- `turbo.json` — `test` task runs for any package with a `test` script (P1 adds one to `@aral/ui`).
- `grep -n "interface ChoiceExercise" -A 12 packages/core/src/types.ts` — no direction/language field (P4 leaves ChoiceView unmarked).
