import { describe, expect, it } from "vitest";
import { enterAction, heartsLossKey, type EnterTarget } from "./lesson-keys";

const t = (over: Partial<EnterTarget> = {}): EnterTarget => ({ tag: null, ariaPressed: null, insideCard: false, isFormField: false, ...over });

describe("heartsLossKey", () => {
  it("changes only when hearts go down", () => {
    expect(heartsLossKey(5, 4, 0)).toBe(1);
    expect(heartsLossKey(4, 2, 1)).toBe(2);
    expect(heartsLossKey(4, 5, 2)).toBe(2); // regeneration: no pulse
    expect(heartsLossKey(3, 3, 2)).toBe(2); // unrelated re-render
  });
});

describe("enterAction", () => {
  it("form fields always keep native Enter", () => {
    expect(enterAction(t({ tag: "input", isFormField: true, insideCard: true }), "answering", true)).toBe("native");
    expect(enterAction(t({ tag: "input", isFormField: true }), "feedback", true)).toBe("native");
  });

  it("feedback: continue from nothing focused, native on a focused control", () => {
    expect(enterAction(t(), "feedback", false)).toBe("continue");
    expect(enterAction(t({ tag: "div", insideCard: true }), "feedback", false)).toBe("continue");
    expect(enterAction(t({ tag: "button" }), "feedback", false)).toBe("native"); // Continue / quit
    expect(enterAction(t({ tag: "a" }), "feedback", false)).toBe("native");
  });

  it("Enter on the already-selected option checks it", () => {
    expect(enterAction(t({ tag: "button", ariaPressed: "true", insideCard: true }), "answering", true)).toBe("check");
  });

  it("Enter on an unselected option selects it natively — never submits the previous pick", () => {
    expect(enterAction(t({ tag: "button", ariaPressed: "false", insideCard: true }), "answering", true)).toBe("native");
  });

  it("a pressed button outside the card or without a staged answer stays native", () => {
    expect(enterAction(t({ tag: "button", ariaPressed: "true", insideCard: false }), "answering", true)).toBe("native");
    expect(enterAction(t({ tag: "button", ariaPressed: "true", insideCard: true }), "answering", false)).toBe("native");
  });

  it("other buttons and links are native", () => {
    expect(enterAction(t({ tag: "button", insideCard: true }), "answering", true)).toBe("native");
    expect(enterAction(t({ tag: "a" }), "answering", true)).toBe("native");
  });

  it("with nothing focused, checks only when an answer is staged", () => {
    expect(enterAction(t(), "answering", true)).toBe("check");
    expect(enterAction(t({ tag: "div", insideCard: true }), "answering", true)).toBe("check");
    expect(enterAction(t(), "answering", false)).toBe("none");
  });
});
