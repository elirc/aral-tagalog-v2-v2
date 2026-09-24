import { describe, expect, it } from "vitest";
import { shouldMoveFocus } from "./route-focus";

describe("shouldMoveFocus", () => {
  it("never on the first render — the browser handles the initial load", () => {
    expect(shouldMoveFocus(null, "/")).toBe(false);
  });
  it("never when the pathname is unchanged (query/filter changes, lesson steps)", () => {
    expect(shouldMoveFocus("/words", "/words")).toBe(false);
    expect(shouldMoveFocus("/lesson/a", "/lesson/a")).toBe(false);
  });
  it("on a real navigation, including lesson → next lesson", () => {
    expect(shouldMoveFocus("/", "/words")).toBe(true);
    expect(shouldMoveFocus("/lesson/a", "/lesson/b")).toBe(true);
  });
  it("tolerates a missing pathname", () => {
    expect(shouldMoveFocus("/", null)).toBe(false);
  });
});
