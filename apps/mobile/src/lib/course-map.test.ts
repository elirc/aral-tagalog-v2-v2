import { describe, expect, it, vi } from "vitest";
import type { UnitOverview } from "@aral/core";
import { buildUnitSearch, filterUnits, lazySearchIndex, searchTerms, unitPositions } from "./course-map";

const unit = (id: string, title: string, tier: string, lessons: string[] = [], description?: string): UnitOverview => ({
  id, title, tier, description, lessons: lessons.map((t, i) => ({ id: `${id}-l${i}`, title: t, xp: 10 })),
});
const units: UnitOverview[] = [
  unit("u1", "Greetings", "foundation", ["Hello", "Goodbye"], "Say kumustá"),
  unit("u2", "Numbers", "foundation", ["One to ten"]),
  unit("u3", "Market", "everyday", ["Buying fruit"]),
  unit("u4", "Pagbati", "everyday", ["Formal greetings"]),
];

describe("course map helpers", () => {
  it("numbers units by course position in O(1)", () => {
    const positions = unitPositions(units);
    expect(positions.get("u3")).toBe(2);
    expect(positions.size).toBe(4);
  });

  it("indexes titles, descriptions, unit numbers and lesson titles, accent-insensitively", () => {
    const search = buildUnitSearch(units);
    expect(search[0]).toContain("kumusta");
    expect(search[0]).toContain("goodbye");
    expect(search[2]).toContain("3");
  });

  it("filters by tier first, then every term", () => {
    const positions = unitPositions(units);
    const index = () => buildUnitSearch(units);
    expect(filterUnits(units, positions, index, "everyday", []).map((u) => u.id)).toEqual(["u3", "u4"]);
    expect(filterUnits(units, positions, index, "everyday", searchTerms("GREETINGS")).map((u) => u.id)).toEqual(["u4"]);
    expect(filterUnits(units, positions, index, undefined, searchTerms("greet")).map((u) => u.id)).toEqual(["u1", "u4"]);
    expect(filterUnits(units, positions, index, "foundation", searchTerms("hello goodbye")).map((u) => u.id)).toEqual(["u1"]);
    expect(filterUnits(units, positions, index, "foundation", searchTerms("fruit"))).toEqual([]);
  });

  it("never builds the search index without a search", () => {
    const search = vi.fn(() => buildUnitSearch(units));
    filterUnits(units, unitPositions(units), search, "foundation", searchTerms("   "));
    expect(search).not.toHaveBeenCalled();
  });

  it("builds the index once per units array, however many keystrokes or clears", () => {
    const index = lazySearchIndex();
    const first = index(units);
    for (let i = 0; i < 5; i++) expect(index(units)).toBe(first);
    const next = [...units];
    expect(index(next)).not.toBe(first);
  });
});
