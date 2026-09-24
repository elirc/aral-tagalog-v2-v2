import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { colors, font, radii, spacing, unitColors } from "@aral/ui";

/*
 * Guards for app/globals.css. The stylesheet grew to 1,000 lines with dead
 * rules, duplicate selectors, hard-coded colours and a shadowed
 * reduced-motion block; these checks keep the round-2 clean-up from rotting.
 */

const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(here, "..");
const css = readFileSync(join(src, "app", "globals.css"), "utf8");
const cssNoComments = css.replace(/\/\*[\s\S]*?\*\//g, "");

function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return tsxFiles(path);
    return path.endsWith(".tsx") ? [path] : [];
  });
}
const tsx = tsxFiles(src).map((file) => readFileSync(file, "utf8")).join("\n");

/** Class names that pages build from data (`tier-${n}`, `lvl${n}`, `unit-c${n}`, feedback phase). */
const DYNAMIC = [/^tier-\d$/, /^lvl\d$/, /^unit-c\d$/, /^(correct|wrong|neutral)$/];

/** Every `.class` in a selector (not in declarations, so `0.5` and `.05em` never count). */
function selectorClasses(sheet: string): Set<string> {
  const out = new Set<string>();
  for (const [, selector] of sheet.matchAll(/([^{}]+)\{/g)) {
    if (selector!.trim().startsWith("@")) continue;
    for (const [, name] of selector!.matchAll(/\.([a-zA-Z_][\w-]*)/g)) out.add(name!);
  }
  return out;
}

describe("globals.css hygiene", () => {
  it("every class it styles is used literally by some component (no dead rules)", () => {
    const unused = [...selectorClasses(cssNoComments)].filter(
      (name) => !DYNAMIC.some((re) => re.test(name)) && !new RegExp(`(?<![\\w-])${name}(?![\\w-])`).test(tsx),
    );
    expect(unused).toEqual([]);
  });

  it("the dynamic class families are really built by a component", () => {
    expect(tsx).toContain("tier-${tier}");
    expect(tsx).toContain("lvl${cell.lvl}");
    expect(tsx).toContain("unit-c${");
    expect(tsx).toMatch(/"correct" : "wrong"/);
  });

  it("contains no hex colours — colours come from @aral/ui tokens", () => {
    expect(cssNoComments.match(/#[0-9a-fA-F]{3,8}\b/g) ?? []).toEqual([]);
  });

  it("has exactly one prefers-reduced-motion block", () => {
    expect(cssNoComments.match(/prefers-reduced-motion/g)).toHaveLength(1);
  });

  it("never removes a focus outline except on the programmatic main target", () => {
    const offenders = [...cssNoComments.matchAll(/([^{}]+)\{[^}]*outline:\s*(none|0)\b[^}]*\}/g)].map((m) => m[1]!.trim());
    expect(offenders).toEqual(["main:focus"]);
  });

  it("every var(--x) it reads is defined by the shared tokens or this file", () => {
    const kebab = (key: string) => key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);
    const defined = new Set<string>([
      ...Object.keys(colors).map(kebab),
      ...Object.keys(spacing).map((k) => `space-${k}`),
      ...Object.keys(radii).map((k) => `radius-${k}`),
      "font-family", "font-sm", "font-md", "font-lg", "font-xl",
      ...unitColors.map((_, i) => `unit-${i + 1}`),
      ...[...cssNoComments.matchAll(/--([\w-]+)\s*:/g)].map((m) => m[1]!),
    ]);
    expect(font.sizeSm).toBe(14); // the four --font-* names above mirror generate-css.ts
    const used = [...cssNoComments.matchAll(/var\(--([\w-]+)/g)].map((m) => m[1]!);
    // --tier-color is set inline from authored content (course map)
    const missing = [...new Set(used)].filter((name) => !defined.has(name) && name !== "tier-color");
    expect(missing).toEqual([]);
  });

  it("section 12 (motion) only attaches animations to elements styled elsewhere", () => {
    const motion = css
      .slice(css.indexOf("12. motion"), css.lastIndexOf("/*", css.indexOf("13. responsive")))
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .replace(/^[^\n]*\n/, ""); // the rest of the heading line
    const withoutBlocks = motion
      .replace(/@keyframes[^{]+\{(?:[^{}]*\{[^{}]*\})*[^{}]*\}/g, "")
      .replace(/@media[^{]+\{[^{}]*\{[^{}]*\}\s*\}/g, "");
    const rules = [...withoutBlocks.matchAll(/([^{}]+)\{([^}]*)\}/g)];
    expect(rules.length).toBeGreaterThan(0);
    for (const [, selector, body] of rules) {
      const props = body!.split(";").map((d) => d.split(":")[0]!.trim()).filter(Boolean);
      expect(props.every((p) => p === "animation" || p === "display"), selector!.trim()).toBe(true);
    }
  });

  it("does not repeat a top-level selector outside the motion section (one rule per selector)", () => {
    // media-query bodies legitimately restate selectors; only top level counts,
    // and section 12 deliberately re-selects elements to attach animations
    const beforeMotion = css.slice(0, css.indexOf("12. motion")).replace(/\/\*[\s\S]*?\*\//g, "");
    let depth = 0;
    let top = "";
    for (const ch of beforeMotion) {
      if (ch === "{") depth++;
      if (depth === 0) top += ch;
      else if (depth === 1 && ch === "{") top += "{";
      if (ch === "}") depth--;
    }
    const selectors = [...top.matchAll(/([^{}]+)\{/g)]
      .map((m) => m[1]!.trim())
      .filter((s) => !s.startsWith("@") && !/^(from|to|\d+%)/.test(s));
    const seen = new Map<string, number>();
    for (const s of selectors) seen.set(s, (seen.get(s) ?? 0) + 1);
    const dupes = [...seen].filter(([s, n]) => n > 1 && s !== ":root").map(([s]) => s);
    expect(dupes).toEqual([]);
  });
});
