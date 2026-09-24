import {
  DEFAULT_LESSON_XP,
  earnedAchievementIds,
  isPerfect,
  levelForXp,
  localDayKey,
  PERFECT_BONUS_XP,
  reduceEvents,
  sessionReviewOutcome,
  sessionXp,
  type ProgressEvent,
  type SessionState,
  type UnitOverview,
  type UserProgress,
} from "@aral/core";

/**
 * The one `lesson_completed` event a finished session produces. Optional
 * fields are omitted rather than sent empty, matching what the server stores.
 */
export function buildCompletionEvent({ session, lessonId, practice, now, id }: {
  session: SessionState;
  lessonId: string;
  practice: boolean;
  now: number;
  id: string;
}): Extract<ProgressEvent, { type: "lesson_completed" }> {
  const { missedExerciseIds, masteredExerciseIds } = sessionReviewOutcome(session);
  return {
    id,
    type: "lesson_completed",
    lessonId,
    occurredAt: now,
    perfect: isPerfect(session),
    // practice replays earn a flat, smaller award and no combo bonus (the
    // server clamps to match); first-time completions add the combo bonus
    xp: sessionXp(session, practice),
    ...(practice ? { practice: true } : {}),
    ...(missedExerciseIds.length > 0 ? { missedExerciseIds } : {}),
    ...(masteredExerciseIds.length > 0 ? { masteredExerciseIds } : {}),
    ...(session.maxCombo > 0 ? { maxCombo: session.maxCombo } : {}),
  };
}

export interface XpLine { label: string; xp: number }

export interface CompletionSummary {
  /** Where the XP came from; sums to `totalXp`. */
  lines: XpLine[];
  /** What the shared reducer credits for this completion, quest reward included. */
  totalXp: number;
  todayXp: number;
  goal: number;
  goalReached: boolean;
  /** achievement ids newly unlocked by this completion */
  newlyUnlocked: string[];
  /** the level just reached, when this completion crossed a threshold */
  leveledUpTo: number | null;
}

/**
 * What the completion screen shows, computed by folding the event onto the
 * current progress with the same reducer server and client use — so the total
 * is what will actually be credited (a replay the reducer treats as practice,
 * or a daily-quest reward it pays out, shows up here too), never a guess.
 */
export function completionSummary({ event, session, practice, before, units, timeZone, now }: {
  event: Extract<ProgressEvent, { type: "lesson_completed" }>;
  session: SessionState;
  practice: boolean;
  before: UserProgress;
  units: UnitOverview[];
  timeZone: string;
  now: number;
}): CompletionSummary {
  const after = reduceEvents([event], timeZone, now, before);
  const day = localDayKey(now, timeZone);
  const totalXp = after.xpTotal - before.xpTotal;
  const questXp = (after.dayStats[day]?.questXp ?? 0) - (before.dayStats?.[day]?.questXp ?? 0);
  const lessonTotal = totalXp - questXp;

  const lines: XpLine[] = [];
  const base = session.lesson.xp || DEFAULT_LESSON_XP;
  if (!practice && lessonTotal === event.xp) {
    lines.push({ label: "Lesson", xp: base });
    if (event.perfect) lines.push({ label: "Perfect bonus", xp: PERFECT_BONUS_XP });
    if (session.comboBonusXp > 0) lines.push({ label: `Combo (best ×${session.maxCombo})`, xp: session.comboBonusXp });
  } else if (lessonTotal > 0) {
    lines.push({ label: "Practice", xp: lessonTotal });
  }
  if (questXp > 0) lines.push({ label: "Daily quest reward", xp: questXp });

  const before_ = new Set(earnedAchievementIds(before, units));
  const todayXp = after.xpByDay[day] ?? 0;
  const levelAfter = levelForXp(after.xpTotal);
  return {
    lines,
    totalXp,
    todayXp,
    goal: after.dailyGoalXp,
    goalReached: todayXp >= after.dailyGoalXp && todayXp > 0,
    newlyUnlocked: earnedAchievementIds(after, units).filter((id) => !before_.has(id)),
    leveledUpTo: levelAfter > levelForXp(before.xpTotal) ? levelAfter : null,
  };
}
