import {
  earnedAchievementIds,
  isPerfect,
  levelForXp,
  localDayKey,
  questStatuses,
  reduceEvents,
  sessionReviewOutcome,
  sessionXp,
  todayStats,
  type ProgressEvent,
  type QuestStatus,
  type SessionState,
  type UnitOverview,
  type UserProgress,
} from "@aral/core";

export interface CompletionSummary {
  xp: number;
  /** how much of `xp` came from the combo (shown separately on the summary) */
  comboXp: number;
  perfect: boolean;
  todayXp: number;
  goal: number;
  goalMet: boolean;
  /** achievement ids newly unlocked by this completion */
  newlyUnlocked: string[];
  /** the level just reached, when this completion crossed a threshold */
  leveledUpTo: number | null;
  /** daily quests this completion finished off (GAM) */
  questsCompleted: QuestStatus[];
  /** wrong answers this session (retries and match-pair misses included) */
  mistakes: number;
  /** distinct exercises solved */
  answered: number;
  /** answered / (answered + mistakes), 0–1; 1 for a clean run */
  accuracy: number;
  maxCombo: number;
}

export interface CompletionInput {
  /** the finished session (`done === true`) */
  session: SessionState;
  /** progress as the player last rendered it */
  progress: UserProgress;
  /** unit index, for the unit/course achievements */
  units: UnitOverview[];
  practice: boolean;
  now: number;
  tz: string;
  eventId: string;
  /**
   * Events appended in the same handler just before completion (match-pairs'
   * `hearts_lost`): folded first so the before/after diff starts from the
   * state the completion actually lands on.
   */
  pending?: ProgressEvent[];
}

/**
 * The single `lesson_completed` event for a finished session and the summary
 * the completion screen shows, computed together and synchronously in the
 * handler that finished the session. Doing it in the handler (not an effect)
 * is what makes the XP number final on the first paint of the completion
 * screen, and the caller's `completionSent` ref keeps it to one event.
 *
 * "What did I just win" is a diff of two derived states — before and after
 * folding this completion — because the reducer credits quest XP itself;
 * there is no claim to compute separately.
 */
export function buildCompletion(input: CompletionInput): { event: ProgressEvent; summary: CompletionSummary } {
  const { session, units, practice, now, tz, eventId } = input;
  const perfect = isPerfect(session);
  // practice replays earn a flat, smaller award and no combo bonus (server
  // clamps to match); first-time completions add whatever the combo earned
  const xp = sessionXp(session, practice);
  const { missedExerciseIds, masteredExerciseIds } = sessionReviewOutcome(session);
  const event: ProgressEvent = {
    id: eventId,
    type: "lesson_completed",
    lessonId: session.lesson.id,
    occurredAt: now,
    perfect,
    xp,
    practice: practice || undefined,
    missedExerciseIds: missedExerciseIds.length > 0 ? missedExerciseIds : undefined,
    masteredExerciseIds: masteredExerciseIds.length > 0 ? masteredExerciseIds : undefined,
    maxCombo: session.maxCombo > 0 ? session.maxCombo : undefined,
  };

  const base = input.pending && input.pending.length > 0 ? reduceEvents(input.pending, tz, now, input.progress) : input.progress;
  const dayKey = localDayKey(now, tz);
  const before = new Set(earnedAchievementIds(base, units));
  const questsBefore = new Set(
    questStatuses(dayKey, todayStats(base, tz, now)).filter((q) => q.complete).map((q) => q.def.id),
  );
  const after = reduceEvents([event], tz, now, base);
  const todayXp = after.xpByDay[dayKey] ?? 0;
  const levelAfter = levelForXp(after.xpTotal);
  const answered = session.solved;
  const mistakes = session.mistakes;

  return {
    event,
    summary: {
      xp,
      comboXp: practice ? 0 : session.comboBonusXp,
      perfect,
      todayXp,
      goal: after.dailyGoalXp,
      goalMet: todayXp >= after.dailyGoalXp,
      newlyUnlocked: earnedAchievementIds(after, units).filter((id) => !before.has(id)),
      leveledUpTo: levelAfter > levelForXp(base.xpTotal) ? levelAfter : null,
      questsCompleted: questStatuses(dayKey, todayStats(after, tz, now)).filter(
        (q) => q.complete && !questsBefore.has(q.def.id),
      ),
      mistakes,
      answered,
      accuracy: answered + mistakes === 0 ? 1 : answered / (answered + mistakes),
      maxCombo: session.maxCombo,
    },
  };
}
