import type { TierUnlockContext } from "./tiers";

/**
 * Internal: a memoised positional index over a course's units, and the unlock
 * rules evaluated against it. The public helpers in tiers.ts, review.ts and
 * discovery.ts used to rescan the whole course (O(units × lessons), several
 * times per call); they now look positions up here. Semantics are unchanged:
 * content-index.test.ts keeps the previous implementations as oracles.
 *
 * Only `courseIndex` and its types are public (re-exported by
 * content-index.ts); everything else is shared plumbing.
 */

/** Where a lesson id first appears in the course. */
export interface LessonPosition {
  unitIndex: number;
  lessonIndex: number;
  /** the unit's tier, or null for a flat course / a unit naming no tier */
  tierId: string | null;
  /** index into `CourseIndex.courseOrder` */
  courseOrdinal: number;
  /** index into `CourseIndex.tierOrder.get(tierId)`; -1 when tierId is null */
  tierOrdinal: number;
}

export interface CourseIndex {
  /** first occurrence of each lesson id (the first-match semantics of a course scan) */
  lessons: Map<string, LessonPosition>;
  /** every lesson id in course order, later duplicates included */
  courseOrder: string[];
  /** tier id -> the lesson ids of the units naming that tier, in course order */
  tierOrder: Map<string, string[]>;
}

/** Anything shaped like the course's unit list (UnitOverview[], Unit[], ...). */
export type CourseUnits = readonly { tier?: string; lessons: readonly { id: string }[] }[];

interface Entry {
  index: CourseIndex;
  unitCount: number;
  lessonCount: number;
  /**
   * false when some unit's `tier` is neither a string nor absent/null (junk
   * the types forbid but JSON can carry); callers then use the plain scans so
   * even that input behaves exactly as before
   */
  regular: boolean;
}

const cache = new WeakMap<CourseUnits, Entry>();

function countLessons(units: CourseUnits): number {
  let n = 0;
  for (const unit of units) n += unit.lessons.length;
  return n;
}

function build(units: CourseUnits): Entry {
  const lessons = new Map<string, LessonPosition>();
  const courseOrder: string[] = [];
  const tierOrder = new Map<string, string[]>();
  let regular = true;
  units.forEach((unit, unitIndex) => {
    const raw = unit.tier as unknown;
    if (raw !== undefined && raw !== null && typeof raw !== "string") regular = false;
    const tierId = typeof raw === "string" ? raw : null;
    let list: string[] | undefined;
    if (tierId !== null) {
      list = tierOrder.get(tierId);
      if (!list) tierOrder.set(tierId, (list = []));
    }
    unit.lessons.forEach((lesson, lessonIndex) => {
      if (!lessons.has(lesson.id))
        lessons.set(lesson.id, {
          unitIndex,
          lessonIndex,
          tierId,
          courseOrdinal: courseOrder.length,
          tierOrdinal: list ? list.length : -1,
        });
      courseOrder.push(lesson.id);
      list?.push(lesson.id);
    });
  });
  return {
    index: { lessons, courseOrder, tierOrder },
    unitCount: units.length,
    lessonCount: courseOrder.length,
    regular,
  };
}

/**
 * Cached by the identity of the `units` array. Unit arrays are treated as
 * immutable; in-place mutation is unsupported. As a guard, the unit and
 * lesson counts are re-checked on every call and a position is re-verified on
 * every lookup, and either mismatch rebuilds; an in-place edit that changes
 * neither (renaming a lesson the caller never looks up) is not detected.
 */
function entryFor(units: CourseUnits, force = false): Entry {
  const hit = force ? undefined : cache.get(units);
  if (hit && hit.unitCount === units.length && hit.lessonCount === countLessons(units)) return hit;
  const entry = build(units);
  cache.set(units, entry);
  return entry;
}

/**
 * The positional index for a course's units, memoised on the identity of the
 * `units` array: pass the same array every time (the loader's `index.units`).
 * Cloning or spreading it per render (`[...units]`) defeats the cache. The
 * returned object is shared; treat it as read-only.
 */
export function courseIndex(units: CourseUnits): CourseIndex {
  return entryFor(units).index;
}

/** The cached entry, or null when the plain scans must be used instead. */
function regularEntry(units: CourseUnits): Entry | null {
  const entry = entryFor(units);
  return entry.regular ? entry : null;
}

/** First position of `lessonId`, re-verified against the array (stale: rebuild once). */
function positionOf(
  units: CourseUnits,
  entry: Entry,
  lessonId: string,
): { entry: Entry; pos: LessonPosition | undefined } {
  const pos = entry.index.lessons.get(lessonId);
  if (pos === undefined || units[pos.unitIndex]?.lessons[pos.lessonIndex]?.id === lessonId) return { entry, pos };
  const fresh = entryFor(units, true);
  return { entry: fresh, pos: fresh.index.lessons.get(lessonId) };
}

// ---------------------------------------------------------------------------
// The plain scans: the pre-index implementations, kept for irregular input.

function scanTierLessonIds(units: CourseUnits, tierId: string): string[] {
  return units.filter((u) => u.tier === tierId).flatMap((u) => u.lessons.map((l) => l.id));
}

function scanTierOfLesson(units: CourseUnits, lessonId: string): string | null {
  for (const unit of units)
    if (unit.lessons.some((l) => l.id === lessonId)) return unit.tier ?? null;
  return null;
}

/** The tier a lesson sits in (first occurrence), or null. */
export function indexedTierOfLesson(units: CourseUnits, lessonId: string): string | null {
  const regular = regularEntry(units);
  if (!regular) return scanTierOfLesson(units, lessonId);
  return positionOf(units, regular, lessonId).pos?.tierId ?? null;
}

/** Lesson ids of a tier in course order. Possibly shared: callers must not mutate. */
export function tierIdsView(units: CourseUnits, tierId: string): readonly string[] {
  const entry = typeof tierId === "string" ? regularEntry(units) : null;
  if (!entry) return scanTierLessonIds(units, tierId);
  return entry.index.tierOrder.get(tierId) ?? [];
}

// ---------------------------------------------------------------------------
// Unlock rules over a prebuilt `done` set, so one course-map render builds it
// once instead of once per helper call.

export function tierUnlockedWith(
  units: CourseUnits,
  tierId: string,
  done: ReadonlySet<string>,
  ctx: TierUnlockContext,
): boolean {
  const tiers = ctx.tiers ?? [];
  const index = tiers.findIndex((t) => t.id === tierId);
  if (index <= 0) return index === 0; // first tier is always open; unknown = locked
  if ((ctx.unlockedTierIds ?? []).includes(tierId)) return true;
  // Course expansion must not revoke access a learner has already earned.
  if (tierIdsView(units, tierId).some((id) => done.has(id))) return true;
  const prevLessons = tierIdsView(units, tiers[index - 1]!.id);
  if (prevLessons.length === 0) return true; // an empty tier can't gate the next one
  return prevLessons.every((id) => done.has(id));
}

function allDone(ids: readonly string[], end: number, done: ReadonlySet<string>): boolean {
  for (let i = 0; i < end; i++) if (!done.has(ids[i]!)) return false;
  return true;
}

export function lessonUnlockedWith(
  units: CourseUnits,
  lessonId: string,
  done: ReadonlySet<string>,
  ctx: TierUnlockContext,
): boolean {
  const regular = regularEntry(units);
  if (!regular) return scanLessonUnlocked(units, lessonId, done, ctx);
  const { entry, pos } = positionOf(units, regular, lessonId);
  if (!pos) return false; // unknown id: fail closed
  const tierId = (ctx.tiers?.length ?? 0) > 0 ? pos.tierId : null;
  // flat course, or a unit that names no tier: order across the whole course
  if (tierId === null) return allDone(entry.index.courseOrder, pos.courseOrdinal, done);
  if (!tierUnlockedWith(units, tierId, done, ctx)) return false;
  // placement skips a prefix of the course, not the tier's own sequence
  return allDone(entry.index.tierOrder.get(tierId)!, pos.tierOrdinal, done);
}

function scanLessonUnlocked(
  units: CourseUnits,
  lessonId: string,
  done: ReadonlySet<string>,
  ctx: TierUnlockContext,
): boolean {
  const tierId = (ctx.tiers?.length ?? 0) > 0 ? scanTierOfLesson(units, lessonId) : null;
  if (tierId === null) {
    for (const unit of units) {
      for (const lesson of unit.lessons) {
        if (lesson.id === lessonId) return true;
        if (!done.has(lesson.id)) return false;
      }
    }
    return false;
  }
  if (!tierUnlockedWith(units, tierId, done, ctx)) return false;
  for (const id of scanTierLessonIds(units, tierId)) {
    if (id === lessonId) return true;
    if (!done.has(id)) return false;
  }
  return false;
}
