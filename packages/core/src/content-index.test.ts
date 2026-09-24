import { describe, expect, it } from "vitest";
import { courseIndex } from "./content-index";
import { findNextLesson, playableLessonIds, type NextLesson } from "./discovery";
import { isLessonUnlocked } from "./review";
import {
  isTierUnlocked,
  suggestedTier,
  tierLessonIds,
  tierOfLesson,
  tierStatuses,
  type TierStatus,
  type TierUnlockContext,
} from "./tiers";
import type { CourseTier, UnitOverview } from "./types";

// ---------------------------------------------------------------------------
// Oracles: the pre-index implementations, copied verbatim (modulo names). The
// memoised helpers must agree with these on every input below.

function oracleTierOfLesson(units: UnitOverview[], lessonId: string): string | null {
  for (const unit of units)
    if (unit.lessons.some((l) => l.id === lessonId)) return unit.tier ?? null;
  return null;
}

function oracleTierLessonIds(units: UnitOverview[], tierId: string): string[] {
  return units.filter((u) => u.tier === tierId).flatMap((u) => u.lessons.map((l) => l.id));
}

function oracleIsTierUnlocked(
  units: UnitOverview[],
  tierId: string,
  completedLessonIds: string[],
  ctx: TierUnlockContext = {},
): boolean {
  const tiers = ctx.tiers ?? [];
  const index = tiers.findIndex((t) => t.id === tierId);
  if (index <= 0) return index === 0;
  if ((ctx.unlockedTierIds ?? []).includes(tierId)) return true;
  const done = new Set(completedLessonIds);
  if (oracleTierLessonIds(units, tierId).some((id) => done.has(id))) return true;
  const prev = tiers[index - 1]!;
  const prevLessons = oracleTierLessonIds(units, prev.id);
  if (prevLessons.length === 0) return true;
  return prevLessons.every((id) => done.has(id));
}

function oracleTierStatuses(
  units: UnitOverview[],
  completedLessonIds: string[],
  ctx: TierUnlockContext = {},
): TierStatus[] {
  const tiers = ctx.tiers ?? [];
  const done = new Set(completedLessonIds);
  const placed = new Set(ctx.unlockedTierIds ?? []);
  return tiers.map((tier, i) => {
    const lessons = oracleTierLessonIds(units, tier.id);
    const lessonsDone = lessons.filter((id) => done.has(id)).length;
    const unlocked = oracleIsTierUnlocked(units, tier.id, completedLessonIds, ctx);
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

function oracleSuggestedTier(
  units: UnitOverview[],
  completedLessonIds: string[],
  ctx: TierUnlockContext = {},
): CourseTier | null {
  const statuses = oracleTierStatuses(units, completedLessonIds, ctx);
  const open = statuses.filter((s) => s.unlocked && s.fraction < 1);
  return open.length > 0 ? open[open.length - 1]!.tier : (statuses[0]?.tier ?? null);
}

function oracleIsLessonUnlocked(
  units: UnitOverview[],
  lessonId: string,
  completedLessonIds: string[],
  ctx: TierUnlockContext = {},
): boolean {
  const done = new Set(completedLessonIds);
  const tierId = (ctx.tiers?.length ?? 0) > 0 ? oracleTierOfLesson(units, lessonId) : null;
  if (tierId === null) {
    for (const unit of units) {
      for (const lesson of unit.lessons) {
        if (lesson.id === lessonId) return true;
        if (!done.has(lesson.id)) return false;
      }
    }
    return false;
  }
  if (!oracleIsTierUnlocked(units, tierId, completedLessonIds, ctx)) return false;
  for (const id of oracleTierLessonIds(units, tierId)) {
    if (id === lessonId) return true;
    if (!done.has(id)) return false;
  }
  return false;
}

function oracleFindNextLesson(
  units: UnitOverview[],
  completed: string[],
  context: TierUnlockContext = {},
  preferredTierId?: string,
): NextLesson | null {
  const done = new Set(completed);
  const candidates = new Map<string, NextLesson>();
  for (const [unitIndex, unit] of units.entries()) {
    const key = unit.tier ?? "";
    if (candidates.has(key)) continue;
    const lesson = unit.lessons.find((entry) => !done.has(entry.id));
    if (lesson) candidates.set(key, { unit, lesson, unitIndex });
  }
  const preferred = preferredTierId ?? oracleSuggestedTier(units, completed, context)?.id;
  const first = preferred ? candidates.get(preferred) : undefined;
  const ordered = first ? [first, ...candidates.values()] : [...candidates.values()];
  return ordered.find(({ lesson }) => oracleIsLessonUnlocked(units, lesson.id, completed, context)) ?? null;
}

function oraclePlayableLessonIds(
  units: UnitOverview[], completed: string[], context: TierUnlockContext = {},
): Set<string> {
  const available = new Set(completed);
  const candidates = new Map<string, string>();
  for (const unit of units) {
    const tier = unit.tier ?? "";
    if (candidates.has(tier)) continue;
    const lesson = unit.lessons.find((entry) => !available.has(entry.id));
    if (lesson) candidates.set(tier, lesson.id);
  }
  for (const id of candidates.values()) {
    if (oracleIsLessonUnlocked(units, id, completed, context)) available.add(id);
  }
  return available;
}

// ---------------------------------------------------------------------------
// Generated courses: 0-8 units of 0-3 lessons, 0-3 tiers, ~10% untiered
// units, ~20% of courses with tiers placed non-contiguously, ~5% duplicate
// lesson ids, completions with ghost ids, placement into real and ghost tiers.

function rng(seed: number) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
}

interface Case {
  units: UnitOverview[];
  tiers: CourseTier[];
  lessonIds: string[];
}

function makeCourse(rnd: () => number): Case {
  const tierCount = Math.floor(rnd() * 4); // 0 = flat
  const tiers: CourseTier[] = Array.from({ length: tierCount }, (_, i) => ({ id: `t${i}`, title: `Tier ${i}` }));
  const unitCount = Math.floor(rnd() * 9);
  const contiguous = rnd() >= 0.2;
  const lessonIds: string[] = [];
  let next = 0;
  const units: UnitOverview[] = Array.from({ length: unitCount }, (_, u) => {
    const lessons = Array.from({ length: Math.floor(rnd() * 4) }, () => {
      const id = lessonIds.length > 0 && rnd() < 0.05
        ? lessonIds[Math.floor(rnd() * lessonIds.length)]! // duplicate id
        : `l${next++}`;
      lessonIds.push(id);
      return { id, title: id, xp: 10 };
    });
    let tier: string | undefined;
    if (tierCount > 0 && rnd() >= 0.1) {
      tier = contiguous
        ? `t${Math.min(tierCount - 1, Math.floor((u / Math.max(1, unitCount)) * tierCount))}`
        : `t${Math.floor(rnd() * tierCount)}`;
    }
    return { id: `u${u}`, title: `Unit ${u}`, ...(tier === undefined ? {} : { tier }), lessons };
  });
  return { units, tiers, lessonIds: [...new Set(lessonIds)] };
}

function makeCompleted(rnd: () => number, c: Case): string[] {
  const mode = rnd();
  // whole prefixes make later tiers reachable; random subsets hit the gaps
  const done = mode < 0.3
    ? c.lessonIds.slice(0, Math.floor(rnd() * (c.lessonIds.length + 1)))
    : c.lessonIds.filter(() => rnd() < 0.5);
  if (rnd() < 0.3) done.push("ghost-lesson");
  return done;
}

const COURSES = 400;

describe("course index parity with the scanning implementations", () => {
  it(`agrees on ${COURSES} generated courses`, () => {
    const rnd = rng(20260923);
    let assertions = 0;
    let unlockedSeen = 0;
    let lockedSeen = 0;
    // collect instead of expect()-per-item: tens of thousands of expect calls
    // with labels cost over a minute on a slow host; a mismatch still names
    // the exact course, completion set, context and probe
    const mismatches: string[] = [];
    const check = (actual: unknown, expected: unknown, where: () => string) => {
      assertions++;
      if (JSON.stringify(actual) !== JSON.stringify(expected))
        mismatches.push(`${where()}: got ${JSON.stringify(actual)}, want ${JSON.stringify(expected)}`);
    };
    for (let n = 0; n < COURSES; n++) {
      const c = makeCourse(rnd);
      const { units, tiers } = c;
      const probeIds = [...c.lessonIds, "nope"];
      const probeTiers = [...tiers.map((t) => t.id), "ghost"];
      for (let k = 0; k < 3; k++) {
        const completed = makeCompleted(rnd, c);
        const placed = tiers.filter(() => rnd() < 0.3).map((t) => t.id);
        if (rnd() < 0.2) placed.push("ghost");
        const contexts: (TierUnlockContext | undefined)[] = [
          undefined, // the pre-tiers 3-argument call
          {},
          { tiers },
          { tiers, unlockedTierIds: placed },
        ];
        for (const ctx of contexts) {
          const label = () => JSON.stringify({ n, k, units, ctx, completed });
          for (const id of probeIds) {
            const expected = oracleIsLessonUnlocked(units, id, completed, ctx);
            const actual = ctx === undefined
              ? isLessonUnlocked(units, id, completed)
              : isLessonUnlocked(units, id, completed, ctx);
            check(actual, expected, () => `isLessonUnlocked ${id} ${label()}`);
            if (expected) unlockedSeen++;
            else lockedSeen++;
          }
          for (const tier of probeTiers)
            check(isTierUnlocked(units, tier, completed, ctx), oracleIsTierUnlocked(units, tier, completed, ctx),
              () => `isTierUnlocked ${tier} ${label()}`);
          check([...playableLessonIds(units, completed, ctx)], [...oraclePlayableLessonIds(units, completed, ctx)],
            () => `playableLessonIds ${label()}`);
          check(tierStatuses(units, completed, ctx), oracleTierStatuses(units, completed, ctx),
            () => `tierStatuses ${label()}`);
          check(suggestedTier(units, completed, ctx), oracleSuggestedTier(units, completed, ctx),
            () => `suggestedTier ${label()}`);
          for (const preferred of [undefined, ...probeTiers])
            check(findNextLesson(units, completed, ctx, preferred), oracleFindNextLesson(units, completed, ctx, preferred),
              () => `findNextLesson ${preferred} ${label()}`);
        }
      }
      for (const id of probeIds)
        check(tierOfLesson(units, id), oracleTierOfLesson(units, id), () => `tierOfLesson ${id} ${JSON.stringify(units)}`);
      for (const tier of probeTiers)
        check(tierLessonIds(units, tier), oracleTierLessonIds(units, tier), () => `tierLessonIds ${tier} ${JSON.stringify(units)}`);
    }
    expect(mismatches.slice(0, 5)).toEqual([]);
    // the generator must actually exercise both outcomes
    expect(unlockedSeen).toBeGreaterThan(1_000);
    expect(lockedSeen).toBeGreaterThan(1_000);
    expect(assertions).toBeGreaterThan(20_000);
  }, 120_000);

  it("agrees on junk the types forbid (non-string tiers, null tiers)", () => {
    const units = [
      { id: "a", title: "A", tier: null, lessons: [{ id: "a1", title: "", xp: 0 }] },
      { id: "b", title: "B", tier: 7, lessons: [{ id: "b1", title: "", xp: 0 }, { id: "b2", title: "", xp: 0 }] },
      { id: "c", title: "C", tier: "t0", lessons: [{ id: "c1", title: "", xp: 0 }] },
    ] as unknown as UnitOverview[];
    const tiers = [{ id: "t0", title: "T0" }] as CourseTier[];
    for (const completed of [[], ["a1"], ["a1", "b1"], ["c1"]]) {
      for (const id of ["a1", "b1", "b2", "c1", "nope"]) {
        expect(isLessonUnlocked(units, id, completed, { tiers })).toBe(oracleIsLessonUnlocked(units, id, completed, { tiers }));
        expect(isLessonUnlocked(units, id, completed)).toBe(oracleIsLessonUnlocked(units, id, completed));
        expect(tierOfLesson(units, id)).toBe(oracleTierOfLesson(units, id));
      }
    }
  });
});

describe("courseIndex memoisation", () => {
  const units = (): UnitOverview[] => [
    { id: "u1", title: "U1", tier: "a", lessons: [{ id: "x", title: "x", xp: 10 }, { id: "y", title: "y", xp: 10 }] },
    { id: "u2", title: "U2", tier: "b", lessons: [{ id: "z", title: "z", xp: 10 }] },
  ];

  it("builds positions, course order and tier order", () => {
    const index = courseIndex(units());
    expect(index.courseOrder).toEqual(["x", "y", "z"]);
    expect(index.tierOrder.get("b")).toEqual(["z"]);
    expect(index.lessons.get("y")).toEqual({ unitIndex: 0, lessonIndex: 1, tierId: "a", courseOrdinal: 1, tierOrdinal: 1 });
  });

  it("returns the same object for the same array and a new one for a new array", () => {
    const a = units();
    expect(courseIndex(a)).toBe(courseIndex(a));
    expect(courseIndex(units())).not.toBe(courseIndex(a));
  });

  it("rebuilds after an in-place lessons.push (unsupported, but guarded)", () => {
    const a = units();
    const before = courseIndex(a);
    expect(isLessonUnlocked(a, "w", ["x", "y", "z"])).toBe(false);
    a[1]!.lessons.push({ id: "w", title: "w", xp: 10 });
    expect(courseIndex(a)).not.toBe(before);
    expect(isLessonUnlocked(a, "w", ["x", "y", "z"])).toBe(true);
    expect(tierLessonIds(a, "b")).toEqual(["z", "w"]);
  });

  it("rebuilds when a looked-up lesson moved without a count change", () => {
    const a = units();
    expect(tierOfLesson(a, "z")).toBe("b");
    // swap two lessons across units in place: counts unchanged, positions stale
    const z = a[1]!.lessons[0]!;
    a[1]!.lessons[0] = a[0]!.lessons[0]!;
    a[0]!.lessons[0] = z;
    expect(tierOfLesson(a, "z")).toBe(oracleTierOfLesson(a, "z"));
    expect(tierOfLesson(a, "x")).toBe(oracleTierOfLesson(a, "x"));
  });

  it("tierLessonIds hands out a copy callers may mutate", () => {
    const a = units();
    tierLessonIds(a, "a").push("mutated");
    expect(tierLessonIds(a, "a")).toEqual(["x", "y"]);
  });
});
