/**
 * Mobile design scale, derived from the shared `@aral/ui` tokens. Pure data:
 * no React Native import, so it is unit-tested directly (tokens.test.ts).
 * Screens read these through `useTheme()`; literal colours outside
 * `@aral/ui` are rejected by no-hex.test.ts.
 */
import { colors, darkColors, font, radii as baseRadii, spacing as baseSpacing, type Palette } from "@aral/ui";

export const spacing = { ...baseSpacing, xxl: 48 } as const;
export const radii = { ...baseRadii, xl: 24 } as const;

/** Type scale: size and line height (≥ size, so large-text settings don't clip). */
export const type = {
  xs: { fontSize: 12, lineHeight: 16 },
  sm: { fontSize: font.sizeSm, lineHeight: 20 },
  md: { fontSize: font.sizeMd, lineHeight: 24 },
  lg: { fontSize: font.sizeLg, lineHeight: 28 },
  xl: { fontSize: font.sizeXl, lineHeight: 34 },
  display: { fontSize: 34, lineHeight: 40 },
} as const;

/** Minimum touch target (Apple HIG 44 pt; Material's 48 dp is met with hitSlop). */
export const hit = 44;

/** Surface lift. Dark mode uses borders instead of shadows, which read as smudges there. */
export function elevation(level: "none" | "sm" | "md", mode: "light" | "dark", palette: Palette) {
  if (level === "none" || mode === "dark") return {};
  const md = level === "md";
  return {
    shadowColor: palette.text,
    shadowOpacity: md ? 0.16 : 0.1,
    shadowRadius: md ? 8 : 3,
    shadowOffset: { width: 0, height: md ? 4 : 1 },
    elevation: md ? 4 : 1,
  };
}

const HEX = /^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i;

/**
 * A tier's accent from the course (`tiers[].color`), for decorative bars and
 * dots only — never text or fills under text, since course authors pick it.
 */
export function tierColor(tiers: { id: string; color?: string }[] | undefined, tierId: string | undefined, palette: Palette): string {
  const color = tiers?.find((tier) => tier.id === tierId)?.color;
  return color && HEX.test(color) ? color : palette.accent;
}

export const palettes = { light: colors as Palette, dark: darkColors };
