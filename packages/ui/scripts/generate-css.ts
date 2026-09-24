import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { colors, darkColors, font, radii, spacing, unitColors, type Palette } from "../src/index";

/**
 * Emits dist/tokens.css from the shared design tokens so the web app and the
 * token source can never drift (they used to be hand-mirrored). camelCase
 * token keys become kebab-case custom properties: primaryFill -> --primary-fill.
 * Rationale for individual values (contrast targets etc.) lives in src/index.ts.
 *
 * Colours are per theme; the spacing / radius / type scales are theme-free and
 * emitted once under :root (--space-md, --radius-lg, --font-md, --font-family).
 */

const kebab = (key: string) => key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

function block(selector: string, palette: Palette): string {
  const lines = Object.entries(palette).map(([key, value]) => `  --${kebab(key)}: ${value};`);
  return `${selector} {\n${lines.join("\n")}\n}`;
}

const px = (n: number) => `${n}px`;
const scales = [
  ...Object.entries(spacing).map(([key, value]) => `  --space-${key}: ${px(value)};`),
  ...Object.entries(radii).map(([key, value]) => `  --radius-${key}: ${px(value)};`),
  `  --font-family: ${font.family};`,
  `  --font-sm: ${px(font.sizeSm)};`,
  `  --font-md: ${px(font.sizeMd)};`,
  `  --font-lg: ${px(font.sizeLg)};`,
  `  --font-xl: ${px(font.sizeXl)};`,
  ...unitColors.map((value, i) => `  --unit-${i + 1}: ${value};`),
];

const css = `/* GENERATED from @aral/ui src/index.ts — do not edit, run the ui build. */
:root {
${scales.join("\n")}
}

${block(":root", colors)}

/* data-theme is stamped on <html> before first paint (web layout.tsx) */
${block(':root[data-theme="dark"]', darkColors)}
`;

const outDir = resolve(dirname(fileURLToPath(import.meta.url)), "..", "dist");
mkdirSync(outDir, { recursive: true });
writeFileSync(join(outDir, "tokens.css"), css);
console.log(`✓ wrote ${join(outDir, "tokens.css")}`);
