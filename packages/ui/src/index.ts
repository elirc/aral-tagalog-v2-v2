/**
 * Shared design tokens (ARCH-02). Platform components live in each app;
 * only the raw values are shared. Web receives these as CSS variables via the
 * generated dist/tokens.css (scripts/generate-css.ts); mobile imports them.
 *
 * Roles, not just colours: a token named `...Text` is safe as text on the
 * page surfaces (bg, bgMuted, and the soft tints), a `...Fill` is safe under
 * `onFill` text, and the rest are decorative (fills, borders, icons). Every
 * ratio quoted below is asserted by src/contrast.test.ts — change a value and
 * that table tells you whether the claim still holds.
 */
export const colors = {
  primary: "#58a700", // decorative green: progress fills, borders, rings (3.0:1 on white — not for text)
  primaryDark: "#4a8f00", // borders/edges only — 4.02:1 on white, 3.67:1 on primarySoft: NOT a text colour
  primaryFill: "#428000", // fill under onFill text — 4.86:1 (white on #4a8f00 is only 4.0:1)
  primaryDeep: "#3d7a00", // pressed/bottom edge of primary buttons
  accent: "#1cb0f6", // decorative blue: borders, selected outlines, chart bars (2.44:1 on white — not for text, not for focus rings)
  danger: "#ea2b2b", // borders and tints; as text use dangerText (4.30:1 on white)
  warning: "#ffc800", // decorative amber fills
  // amber readable as TEXT: 5.32:1 on white, 4.97:1 on bgMuted, 4.76:1 on warningSoft
  // (#a97e00 was only 3.70:1 on white)
  warningText: "#836800",
  heart: "#ff4b4b", // heart icon/fill; the count as text uses heartText (#ff4b4b is 3.30:1 on white)
  text: "#3c3c3c",
  // was #777 (≈4.2:1 on bgMuted, below AA for the small labels using it); 7.0:1 on white
  textMuted: "#595959",
  bg: "#ffffff",
  bgMuted: "#f7f7f7",
  border: "#e5e5e5", // dividers and card edges (decorative)
  borderStrong: "#d5d5d5", // hover edges (decorative)
  correctBg: "#d7ffb8",
  wrongBg: "#ffdfe0",
  // soft tints for selected / earned / highlighted states
  accentSoft: "#e7f6fd",
  primarySoft: "#eef8e3",
  // --- round 2: role tokens (added; nothing above was renamed) ---
  accentText: "#0a72a8", // links and blue text: 5.27:1 on white, 4.77:1 on accentSoft; also the focus ring (≥3:1)
  accentFill: "#0a72a8", // blue fill under onFill text: 5.27:1 (white on accent is 2.44:1)
  primaryText: "#3d7a00", // green text: 5.27:1 on white, 4.81:1 on primarySoft
  warningSoft: "#fff2c9", // amber tint behind warningText (badges)
  heartText: "#d42020", // heart count as text: 5.21:1 on white
  dangerText: "#c81e1e", // error text: 5.74:1 on white, 4.61:1 on wrongBg
  onFill: "#ffffff", // text on primaryFill / accentFill
  borderInput: "#858585", // text-field and select edges: ≥3:1 against bg and bgMuted (WCAG 1.4.11)
} as const;

/** Same keys as `colors`, any value — the contract both palettes satisfy. */
export type Palette = { readonly [K in keyof typeof colors]: string };

/**
 * Dark palette. Web applies these under :root[data-theme="dark"]; mobile uses
 * them for system dark mode.
 */
export const darkColors: Palette = {
  primary: "#6abe1e",
  primaryDark: "#58a700", // borders/edges — 5.04:1 on bg but 4.08:1 on primarySoft, so text uses primaryText
  primaryFill: "#3d7a00", // fill under white text — 5.27:1 (#58a700 would be 3.0:1)
  primaryDeep: "#2b5500",
  accent: "#1cb0f6", // 6.2:1 on bg, but white on it is still 2.44:1 — use accentFill under text
  danger: "#ea2b2b",
  warning: "#ffc800",
  warningText: "#e6c14a",
  heart: "#ff4b4b",
  text: "#e6e6e6",
  textMuted: "#a8a8a8",
  bg: "#20262e",
  bgMuted: "#14181d",
  border: "#39424d",
  borderStrong: "#4a545f",
  correctBg: "#24430e",
  wrongBg: "#4d1a1f",
  accentSoft: "#10394f",
  primarySoft: "#223b10",
  accentText: "#6fc7f0",
  accentFill: "#0a72a8",
  primaryText: "#6abe1e",
  warningSoft: "#45380c",
  heartText: "#ff4b4b", // 4.62:1 on bg, 5.40:1 on bgMuted
  dangerText: "#ff6b6b",
  onFill: "#ffffff",
  borderInput: "#707c8a",
};

export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

export const radii = { sm: 8, md: 12, lg: 16, pill: 999 } as const;

export const font = {
  family: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  sizeSm: 14,
  sizeMd: 17,
  sizeLg: 22,
  sizeXl: 28,
} as const;

/**
 * Decorative course-map badge colours, cycled per unit. Theme-independent and
 * never behind meaningful text (the unit number on them is aria-hidden; the
 * unit title beside the badge carries the information).
 */
export const unitColors = ["#4a8f00", "#1cb0f6", "#ce82ff", "#ff9600", "#ff4b4b", "#2bb6a3"] as const;
