import { normalizeSearch, type UnitOverview } from "@aral/core";

export interface IndexedUnit<U extends UnitOverview = UnitOverview> {
  unit: U;
  /** position within the list being searched (not the whole course) */
  index: number;
  /** normalised title, description, course-wide number and lesson titles */
  haystack: string;
}

export type UnitFilter = "all" | "completed" | "unfinished";

/**
 * Normalise every searchable field once per unit list. The course map used to
 * run `matchesSearch` — NFD plus two regexes over every field of 800+ units —
 * on each keystroke; this moves that to one pass when the list changes.
 */
export function buildUnitIndex<U extends UnitOverview>(units: U[], offset: number): IndexedUnit<U>[] {
  return units.map((unit, index) => ({
    unit,
    index,
    haystack: normalizeSearch(
      [unit.title, unit.description, String(offset + index + 1), ...unit.lessons.map((lesson) => lesson.title)]
        .filter(Boolean)
        .join(" "),
    ),
  }));
}

/** Same matching rule as core's `matchesSearch`: every query term appears somewhere. */
export function filterUnits<U extends UnitOverview>(
  indexed: IndexedUnit<U>[],
  query: string,
  filter: UnitFilter | string,
  done: ReadonlySet<string>,
): IndexedUnit<U>[] {
  const terms = normalizeSearch(query).split(" ").filter(Boolean);
  return indexed.filter(({ unit, haystack }) => {
    if (filter !== "all") {
      const completed = unit.lessons.every((lesson) => done.has(lesson.id));
      if (filter === "completed" ? !completed : completed) return false;
    }
    return terms.every((term) => haystack.includes(term));
  });
}
