import { normalizeSearch, type UnitOverview } from "@aral/core";

/**
 * Pure helpers behind the course map (M-05, M-06). The map lists up to 2,850
 * units; everything per-row must be O(1) and everything per-keystroke must
 * avoid rebuilding what doesn't change.
 */

/** unit id → 0-based position in the whole course (unit numbers), built once per index. */
export function unitPositions(units: readonly UnitOverview[]): Map<string, number> {
  return new Map(units.map((unit, i) => [unit.id, i]));
}

/** Normalised search text per unit, parallel to `units`: title, description, unit number, lesson titles. */
export function buildUnitSearch(units: readonly UnitOverview[]): string[] {
  return units.map((unit, i) =>
    normalizeSearch([unit.title, unit.description, String(i + 1), ...unit.lessons.map((lesson) => lesson.title)].filter(Boolean).join(" ")),
  );
}

/** Query → normalised terms; an empty list means "no search". */
export function searchTerms(query: string): string[] {
  return normalizeSearch(query).split(" ").filter(Boolean);
}

/**
 * Units in `tierId` (all when undefined) that match every term. The tier test
 * runs first, so a search inside a 300-unit tier scans 300 strings, not 2,850.
 * `search` is only read when there are terms.
 */
export function filterUnits(
  units: readonly UnitOverview[],
  positions: ReadonlyMap<string, number>,
  search: () => readonly string[],
  tierId: string | undefined,
  terms: readonly string[],
): UnitOverview[] {
  const inTier = tierId ? units.filter((unit) => unit.tier === tierId) : [...units];
  if (terms.length === 0) return inTier;
  const index = search();
  return inTier.filter((unit) => {
    const position = positions.get(unit.id);
    const text = position === undefined ? undefined : index[position];
    return text !== undefined && terms.every((term) => text.includes(term));
  });
}

/** A lazily built, memoised search index for one `units` array — built on first search, never dropped. */
export function lazySearchIndex(): (units: readonly UnitOverview[]) => readonly string[] {
  let source: readonly UnitOverview[] | null = null;
  let built: string[] = [];
  return (units) => {
    if (source !== units) {
      built = buildUnitSearch(units);
      source = units;
    }
    return built;
  };
}
