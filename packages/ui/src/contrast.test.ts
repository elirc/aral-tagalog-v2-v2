import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { blend, contrastRatio, relativeLuminance } from "./contrast";
import { colors, darkColors, unitColors, type Palette } from "./index";

/*
 * The palette's contrast claims, as a table. Each row is a foreground/background
 * pair the web CSS (or mobile styles) actually renders; run in both themes.
 * AA: 4.5:1 for text under 24px (18.66px bold), 3:1 for large text and for
 * non-text UI such as focus rings and text-field edges (WCAG 1.4.3 / 1.4.11).
 */
type Key = keyof Palette;
const TEXT: Array<[fg: Key, bg: Key, where: string]> = [
  ["text", "bg", "body copy on cards"],
  ["text", "bgMuted", "body copy on the page"],
  ["textMuted", "bg", "secondary labels on cards"],
  ["textMuted", "bgMuted", "secondary labels on the page"],
  ["textMuted", "correctBg", "hint text inside the correct feedback sheet"],
  ["accentText", "bg", "links, text buttons"],
  ["accentText", "bgMuted", "links on the page background"],
  ["accentText", "accentSoft", "tier-2 badge, placement hover"],
  ["primaryText", "bg", "hero kicker, level-up line, goal met"],
  ["primaryText", "primarySoft", "current nav tab, active goal preset, tier-1 badge, combo badge"],
  ["warningText", "bg", "XP chip, done tags, quest reward"],
  ["warningText", "bgMuted", "XP value on the page background"],
  ["warningText", "warningSoft", "tier-3 badge"],
  ["heartText", "bg", "header hearts count"],
  ["heartText", "bgMuted", "lesson hearts count"],
  ["dangerText", "bg", "form errors, expired-session link"],
  ["dangerText", "wrongBg", "error text on the wrong tint"],
  ["onFill", "primaryFill", "primary buttons, level chip"],
  ["onFill", "accentFill", "audio buttons"],
];
const NON_TEXT: Array<[fg: Key, bg: Key, where: string]> = [
  ["accentText", "bg", "focus ring on cards"],
  ["accentText", "bgMuted", "focus ring on the page"],
  ["borderInput", "bg", "text-field edge against its own fill"],
  ["borderInput", "bgMuted", "text-field edge against the page"],
];

const palettes: Array<[string, Palette]> = [["light", colors], ["dark", darkColors]];

describe("contrast math", () => {
  it("matches the WCAG reference points", () => {
    assert.equal(relativeLuminance("#000000"), 0);
    assert.equal(relativeLuminance("#ffffff"), 1);
    assert.equal(contrastRatio("#000000", "#ffffff").toFixed(2), "21.00");
    assert.equal(contrastRatio("#ffffff", "#ffffff"), 1);
    // order-independent
    assert.equal(contrastRatio("#595959", "#ffffff"), contrastRatio("#ffffff", "#595959"));
    // #767676 is the well-known lightest grey that passes 4.5:1 on white
    assert.ok(contrastRatio("#767676", "#ffffff") >= 4.5);
    assert.ok(contrastRatio("#777777", "#ffffff") < 4.5);
  });

  it("blends like opacity on an opaque background", () => {
    assert.equal(blend("#000000", "#ffffff", 0.5), "#808080");
    assert.equal(blend("#123456", "#ffffff", 1), "#123456");
    assert.equal(blend("#123456", "#ffffff", 0), "#ffffff");
  });

  it("rejects colours it cannot measure", () => {
    assert.throws(() => relativeLuminance("red"));
    assert.throws(() => relativeLuminance("#fff"));
  });
});

for (const [theme, palette] of palettes) {
  describe(`${theme} palette`, () => {
    for (const [fg, bg, where] of TEXT) {
      it(`${fg} on ${bg} is ≥ 4.5:1 (${where})`, () => {
        const ratio = contrastRatio(palette[fg], palette[bg]);
        assert.ok(ratio >= 4.5, `${theme} ${fg} ${palette[fg]} on ${bg} ${palette[bg]} is ${ratio.toFixed(2)}:1`);
      });
    }
    for (const [fg, bg, where] of NON_TEXT) {
      it(`${fg} against ${bg} is ≥ 3:1 (${where})`, () => {
        const ratio = contrastRatio(palette[fg], palette[bg]);
        assert.ok(ratio >= 3, `${theme} ${fg} against ${bg} is ${ratio.toFixed(2)}:1`);
      });
    }
  });
}

describe("documented failures stay documented", () => {
  // These tokens are decorative on purpose. If one of them ever passes, the
  // comment in index.ts that forbids it as text can be relaxed; until then the
  // CSS must keep using the *Text / *Fill variant.
  it("accent is not a text colour or a ring colour in light", () => {
    assert.ok(contrastRatio(colors.accent, colors.bg) < 3);
    assert.ok(contrastRatio(colors.onFill, colors.accent) < 4.5);
  });
  it("primaryDark is not a text colour", () => {
    assert.ok(contrastRatio(colors.primaryDark, colors.primarySoft) < 4.5);
    assert.ok(contrastRatio(darkColors.primaryDark, darkColors.primarySoft) < 4.5);
  });
  it("heart and danger are not text colours in light", () => {
    assert.ok(contrastRatio(colors.heart, colors.bg) < 4.5);
    assert.ok(contrastRatio(colors.danger, colors.bg) < 4.5);
  });
  it("opacity on locked cards would fail — locked states recolour instead", () => {
    assert.ok(contrastRatio(blend(colors.textMuted, colors.bg, 0.6), colors.bg) < 4.5);
  });
});

describe("palette shape", () => {
  it("light and dark palettes define exactly the same keys", () => {
    assert.deepEqual(Object.keys(darkColors).sort(), Object.keys(colors).sort());
  });
  it("every value is a #rrggbb colour (the CSS generator and the math depend on it)", () => {
    for (const [, palette] of palettes) {
      for (const [key, value] of Object.entries(palette)) assert.match(value, /^#[0-9a-f]{6}$/, key);
    }
    for (const value of unitColors) assert.match(value, /^#[0-9a-f]{6}$/);
  });
});
