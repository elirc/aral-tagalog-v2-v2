# 10: Quests and combo XP: derived, not claimed

## Date / commit(s)

- 2026-08-20 · `22e4e1f` "Add difficulty tiers, daily quests, two exercise types, and double the
  course". Its message ends: *"Not verified by a build: Node was unavailable in the authoring
  environment, so nothing here has been compiled, typechecked or tested."*
- 2026-09-01 · `3b6d2e4` "Fix readonly never[] cast in frozen emptyDayStats": *"Found by the first
  real typecheck run."*

## What happened

Daily quests ("earn 50 XP today", "finish 2 perfect lessons") pay bonus XP. The obvious design
is a `quest_claimed` event: the client notices a quest is complete, shows a "Claim" button, and
sends an event granting the reward. Aral doesn't have that event.

Instead:
- **The day's quest set is a pure function of the local day key.** `dailyQuests(dayKey)` seeds
  a shuffle with an FNV-1a hash of `"2026-08-20"`, so every client and the server draw the same
  three quests without talking to each other.
- **The reducer keeps per-day counters** (`dayStats`: `lessonXp`, `lessons`, `perfect`,
  `practice`, `mistakesCleared`, `maxCombo`) and, after *every* lesson completion, calls
  `pendingQuestRewards(day, stats)` and credits whatever just completed. `stats.questIds` records
  what has been paid, which makes crediting idempotent across re-folds.
- **Quest targets read `lessonXp`, never `questXp`.** A reward can't count toward an XP quest,
  so a reward can never complete the quest that paid it, and there's no loop.

Combo XP follows the same logic. From the third consecutive correct answer, each further one adds
1 XP, capped at `MAX_COMBO_BONUS_XP` (10). The cap is what makes it checkable on the server:
`sanitizeEvents` clamps a completion to `lessonXp(lesson, perfect) + MAX_COMBO_BONUS_XP`, and it
clamps a claimed `maxCombo` to the lesson's own exercise count, because combo quests pay out on
that number.

## The junior move

The claim event. It's how most games do it, it's easy to explain, and it gives the UI a
satisfying button. Then you need server validation for the claim: is the quest in today's set?
Is it actually complete? Has it been claimed already? That's a second implementation of the
quest rules, on the server, that has to agree with the client's. And an extra event type that a
hostile client can forge, replay, or send for yesterday's quests.

## The senior move

Ask whether the reward is a *decision the user makes* or a *consequence of what they did*. A
quest reward is a consequence. Consequences should be derived, so there's nothing to forge.
`CLAUDE.md` makes it a project rule: *"There is no claim endpoint and no claim event to forge —
server and clients run the same reducer."*

The design only works if three properties hold, and each has a test:

1. **Determinism.** Everyone must draw the same quests for a day. Test: "is deterministic in the
   day key — every client and the server agree".
2. **Idempotency without a claim.** A finished quest is paid exactly once however many lessons
   follow. Test: "credits a finished quest's XP and never credits it twice".
3. **Overlay equivalence.** The server folds everything from scratch, while a client folds its
   outbox on top of a baseline. Both must land on the same `xpTotal` and the same `dayStats`.
   Test: "folds an outbox over a baseline to the same place as one full fold". `docs/TESTING.md`
   calls it *"the property the whole derived-reward design rests on."*

Two smaller details are worth noticing:
- `emptyDayStats` is `Object.freeze`d because `todayStats()` hands it out directly, and a caller
  mutating it would corrupt every later read. That freeze is what failed to typecheck
  (`Object.freeze([])` infers `readonly never[]`), which `3b6d2e4` fixed.
- `dayStats` is trimmed to `DAY_STATS_KEPT` (90) days so the baseline doesn't grow forever, but
  `xpByDay` is *not* trimmed, because the stats page draws history from it. The engineering report
  lists this among the lines to *"read the comment before simplifying."*

**About that commit message.** `22e4e1f` added 18,895 lines, including a new reducer path that
pays XP, written on a machine where nothing could compile or run. The message said so in plain
words and listed the commands to run first. That's the right behaviour when you can't verify:
don't pretend. Then look at the follow-through. The first real typecheck, twelve days later,
found one error (`3b6d2e4`). The next commit, `caa18dc`, records "typecheck 10/10 packages, 239
tests passing". The feature branch never went to `main`. An unverified commit is acceptable on a
branch only if the verification actually happens before anything depends on it, and here it did.

## Evidence

- `packages/core/src/quests.ts`: `QUEST_POOL`, `seedFor` (FNV-1a), `dailyQuests`, `questValue`
  (`case "xp": return day.lessonXp`), `pendingQuestRewards`, `emptyDayStats` and its freeze
  comment.
- `packages/core/src/events.ts`: `reduceEvents`, the block beginning *"Quest rewards are credited
  here rather than claimed by their own event"*, plus `DAY_STATS_KEPT`, `trimDayStats` and
  `MAX_CLAIMABLE_COMBO`.
- `packages/core/src/xp.ts`: `MAX_COMBO_BONUS_XP`. `apps/api/src/sync-validation.ts`: the combo
  cap and the `maxCombo` clamp in `sanitizeEvents`.
- `packages/core/src/quests.test.ts`, `packages/core/src/events.test.ts`, `packages/core/src/combo.test.ts`.
- `git show 3b6d2e4`: the one-line type fix.

## What it cost / what would prove it wrong

**Cost.** No "Claim!" moment in the UI. The reward just lands, which is a product trade-off
someone should make on purpose. Quest logic runs on every completion on every device. And XP
assertions in tests can no longer be literals: they read `+ questXpTotal(p)`, because which
quests fall on a fixture's dates changes the total.

**The hidden commitment is the one to watch.** The comment on `dailyQuests` says *"a past day
always replays the set it was actually played with."* That holds only while `QUEST_POOL` doesn't
change. The shuffle runs over the pool, so adding, removing or reordering a quest reshuffles
*every past day*, and because rewards are derived on every fold, every learner's historical
`xpTotal` changes on the next sync. It's the same retroactivity as entry 07, arriving through a
content edit rather than a policy edit. A senior would either make the pool append-only and
version the selection by date, or accept the retroactivity explicitly. Today it's implicit.

**What would prove it wrong:**
- Client and server XP disagreeing after a sync. That would mean the overlay-equivalence property
  broke, perhaps through a quest metric computed from something the baseline doesn't carry.
- Learners' totals moving after a deploy that only touched `QUEST_POOL`.
- Product research showing that the explicit claim moment drives engagement. Then the design
  needs a *cosmetic* claim (UI only, no event) rather than a real one.

## Transferable principle

If a reward follows from what the user did, derive it from what they did. Don't accept a claim
for it. Then write down the properties the derivation depends on (determinism, idempotency,
equivalence between full and incremental computation) and test each one, including the ones that
quietly assume your inputs never change.

## Interview angle

"Daily quests had no claim event. The quest set was a hash of the local date, and the shared
reducer credited rewards as it folded completions, so there was nothing for a client to forge
and no second implementation on the server. The design depends on three properties I tested
directly: determinism, pay-once, and full-fold equals outbox-over-baseline." Then show you see the
edge: "the catch is that editing the quest pool changes history, because every past day's quests
are recomputed."
