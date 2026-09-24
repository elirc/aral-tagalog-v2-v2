import { describe, expect, it } from "vitest";
import { elevation, hit, palettes, tierColor, type } from "./tokens";

function luminance(hex: string): number {
  const full = hex.length === 4 ? `#${[...hex.slice(1)].map((c) => c + c).join("")}` : hex;
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(full.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
};

describe("mobile design tokens", () => {
  it("line heights never clip their font size", () => {
    for (const step of Object.values(type)) expect(step.lineHeight).toBeGreaterThanOrEqual(step.fontSize);
  });

  it("touch targets meet the 44 pt minimum", () => {
    expect(hit).toBeGreaterThanOrEqual(44);
  });

  it.each(["light", "dark"] as const)("%s: button text and the colour pairs screens use reach 4.5:1", (mode) => {
    const p = palettes[mode];
    expect(contrast(p.onFill, p.primaryFill)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.onFill, p.accentFill)).toBeGreaterThanOrEqual(4.5);
    for (const surface of [p.bg, p.bgMuted]) {
      expect(contrast(p.text, surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(p.textMuted, surface)).toBeGreaterThanOrEqual(4.5);
    }
    expect(contrast(p.heartText, p.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.dangerText, p.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.accentText, p.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.primaryText, p.bg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.text, p.correctBg)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(p.text, p.wrongBg)).toBeGreaterThanOrEqual(4.5);
  });

  it("tier colours come from the course, with a safe fallback", () => {
    const tiers = [{ id: "a", color: "#ce82ff" }, { id: "b", color: "red; x" }, { id: "c" }];
    expect(tierColor(tiers, "a", palettes.light)).toBe("#ce82ff");
    expect(tierColor(tiers, "b", palettes.light)).toBe(palettes.light.accent);
    expect(tierColor(tiers, "c", palettes.dark)).toBe(palettes.dark.accent);
    expect(tierColor(undefined, undefined, palettes.light)).toBe(palettes.light.accent);
  });

  it("dark mode has no shadows", () => {
    expect(elevation("md", "dark", palettes.dark)).toEqual({});
    expect(elevation("md", "light", palettes.light)).toMatchObject({ elevation: 4 });
  });
});
