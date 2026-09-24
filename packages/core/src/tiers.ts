import { indexedTierOfLesson, tierIdsView, tierUnlockedWith } from "./course-index";
import type { CourseTier, UnitOverview } from "./types";

/**
 * Difficulty tracks (CNT). A tier is a run of units at one skill level;
 * `Unit.tier` names the tier it belongs to. Tiers exist so a learner who is
 * not a beginner can be *placed* into a later track rather than replaying
 * material they already know: entering a tier unlocks its first lesson
 * without completing everything before it.
 *
 * Everything here degrades to the flat-course behaviour when a bundle has no
 * tiers (or when units don't name one), so an untiered bundle still works.
 */

/** Units belonging to a tier, in course order. */
export function unitsInTier(units: UnitOverview[], tierId: string): UnitOverview[] {
  return units.filter((u) => u.tier === tierId);
}

/**
 * The tier a lesson sits in, or null when the course is flat / the unit names
 * no tier. Lessons outside every tier fall back to linear unlocking.
 */
export function tierOfLesson(units: UnitOverview[], lessonId: string): string | null {
  // memoised positional lookup (course-index.ts); first occurrence wins, as
  // with the course scan it replaced
  return indexedTierOfLesson(units, lessonId);
}

/** Every lesson id in a tier, in course order. */
export function tierLessonIds(units: UnitOverview[], tierId: string): string[] {
  // a copy: the indexed list is shared, and callers may mutate what they get
  return [...tierIdsView(units, tierId)];
}

export interface TierUnlockContext {
  /** ordered tiers from the bundle; omit for a flat course */
  tiers?: CourseTier[];
  /** tiers the learner explicitly placed into (`tier_started` events) */
  unlockedTierIds?: string[];
}

/**
 * A tier is playable when it is the first one, when the learner placed into
 * it, or when every lesson of the previous tier is done. Unknown tier ids
 * (content skew: a bundle rolled back below a tier the user started) are
 * treated as locked rather than throwing.
 */
export function isTierUnlocked(
  units: UnitOverview[],
  tierId: string,
  completedLessonIds: string[],
  ctx: TierUnlockContext = {},
): boolean {
  // the rules (first / placed / already started / previous tier finished)
  // live in course-index.ts, shared with callers that hold a prebuilt set
  return tierUnlockedWith(units, tierId, new Set(completedLessonIds), ctx);
}

export interface TierStatus {
  tier: CourseTier;
  unlocked: boolean;
  /** how the tier became playable — drives the course-map label */
  reason: "first" | "placed" | "earned" | "locked";
  lessonsTotal: number;
  lessonsDone: number;
  /** 0..1 */
  fraction: number;
}

/** Per-tier unlock + completion summary for the course map. */
export function tierStatuses(
  units: UnitOverview[],
  completedLessonIds: string[],
  ctx: TierUnlockContext = {},
): TierStatus[] {
  const tiers = ctx.tiers ?? [];
  const done = new Set(completedLessonIds);
  const placed = new Set(ctx.unlockedTierIds ?? []);
  return tiers.map((tier, i) => {
    const lessons = tierIdsView(units, tier.id);
    const lessonsDone = lessons.filter((id) => done.has(id)).length;
    const unlocked = tierUnlockedWith(units, tier.id, done, ctx);
    const reason: TierStatus["reason"] = !unlocked
      ? "locked"
      : i === 0
        ? "first"
        : placed.has(tier.id)
          ? "placed"
          : "earned";
    return {
      tier,
      unlocked,
      reason,
      lessonsTotal: lessons.length,
      lessonsDone,
      fraction: lessons.length === 0 ? 0 : lessonsDone / lessons.length,
    };
  });
}

/**
 * The tier a learner should be offered on the placement screen: the last one
 * they could plausibly skip into. Purely advisory — the UI lets them pick any.
 */
export function suggestedTier(
  units: UnitOverview[],
  completedLessonIds: string[],
  ctx: TierUnlockContext = {},
): CourseTier | null {
  const statuses = tierStatuses(units, completedLessonIds, ctx);
  const open = statuses.filter((s) => s.unlocked && s.fraction < 1);
  return open.length > 0 ? open[open.length - 1]!.tier : (statuses[0]?.tier ?? null);
}
