import { describe, expect, it } from "vitest";
import { shuffled } from "./shuffle";

const items = ["a", "b", "c", "d", "e", "f"];

describe("seeded option order (M-15)", () => {
  it("is a permutation and leaves the input alone", () => {
    const input = [...items];
    const out = shuffled(input, "ex1:0");
    expect([...out].sort()).toEqual(items);
    expect(input).toEqual(items);
  });

  it("is stable for one seed, so re-renders never reshuffle", () => {
    expect(shuffled(items, "ex1:0")).toEqual(shuffled(items, "ex1:0"));
  });

  it("changes across attempts, so a retried miss isn't memorised by position", () => {
    const orders = new Set(Array.from({ length: 8 }, (_, attempt) => shuffled(items, `ex1:${attempt}`).join("")));
    expect(orders.size).toBeGreaterThan(1);
  });

  it("differs between exercises whose ids have the same length", () => {
    expect(shuffled(items, "ex-aaa:0").join("")).not.toBe(shuffled(items, "ex-bbb:0").join(""));
  });
});
