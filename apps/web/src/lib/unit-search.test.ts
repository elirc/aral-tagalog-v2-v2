import { describe, expect, it } from "vitest";
import { matchesSearch, type UnitOverview } from "@aral/core";
import { buildUnitIndex, filterUnits } from "./unit-search";

const unit = (id: string, title: string, lessons: string[], description = ""): UnitOverview =>
  ({ id, title, description, tier: "t1", lessons: lessons.map((t, i) => ({ id: `${id}-l${i}`, title: t, xp: 10 })) }) as unknown as UnitOverview;

const units = [
  unit("u1", "Pagbati", ["Kumusta", "Paalam"], "Greetings"),
  unit("u2", "Pamilya", ["Nanay at Tatay"], "Family"),
  unit("u3", "Pagkain", ["Kain tayo!"], "Food and eating"),
];
const idx = buildUnitIndex(units, 10);
const none = new Set<string>();

describe("unit search index", () => {
  it("empty query returns every unit, in order", () => {
    expect(filterUnits(idx, "", "all", none).map((x) => x.unit.id)).toEqual(["u1", "u2", "u3"]);
    expect(filterUnits(idx, "   ", "all", none)).toHaveLength(3);
  });

  it("matches accent- and case-insensitively across title, description and lesson titles", () => {
    expect(filterUnits(idx, "KUMUSTÁ", "all", none).map((x) => x.unit.id)).toEqual(["u1"]);
    expect(filterUnits(idx, "family", "all", none).map((x) => x.unit.id)).toEqual(["u2"]);
    expect(filterUnits(idx, "kain tayo", "all", none).map((x) => x.unit.id)).toEqual(["u3"]);
  });

  it("matches the course-wide unit number (offset + position)", () => {
    expect(filterUnits(idx, "12", "all", none).map((x) => x.unit.id)).toEqual(["u2"]);
    expect(idx[2]!.index).toBe(2);
  });

  it("filters completed / unfinished by the done set", () => {
    const done = new Set(["u2-l0"]);
    expect(filterUnits(idx, "", "completed", done).map((x) => x.unit.id)).toEqual(["u2"]);
    expect(filterUnits(idx, "", "unfinished", done).map((x) => x.unit.id)).toEqual(["u1", "u3"]);
  });

  it("agrees with core's matchesSearch (same rule, precomputed)", () => {
    for (const q of ["pag", "food eating", "tatay nanay", "zzz", "11", "paalam greetings"]) {
      const expected = units.filter((u, i) => matchesSearch(q, u.title, u.description, String(10 + i + 1), ...u.lessons.map((l) => l.title)));
      expect(filterUnits(idx, q, "all", none).map((x) => x.unit), q).toEqual(expected);
    }
  });
});
