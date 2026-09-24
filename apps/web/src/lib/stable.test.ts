import { describe, expect, it } from "vitest";
import { stableArray } from "./stable";

describe("stableArray", () => {
  it("returns the previous reference when contents are equal", () => {
    const prev = ["a", "b"];
    expect(stableArray(prev, ["a", "b"])).toBe(prev);
    expect(stableArray([], [])).toHaveLength(0);
  });
  it("returns the new array when anything differs", () => {
    const next = ["a", "c"];
    expect(stableArray(["a", "b"], next)).toBe(next);
    const longer = ["a", "b", "c"];
    expect(stableArray(["a", "b"], longer)).toBe(longer);
    const reordered = ["b", "a"];
    expect(stableArray(["a", "b"], reordered)).toBe(reordered);
  });
  it("adopts the first array it sees", () => {
    const first = ["x"];
    expect(stableArray(undefined, first)).toBe(first);
  });
});
