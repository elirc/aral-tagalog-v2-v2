import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Colours come from `@aral/ui` through `useTheme()` (M-18): a literal hex in a
 * screen or component drifts from the palette and breaks dark mode. Config
 * (app.json) and the token module itself are not UI code and are not scanned.
 */
const ROOTS = ["app", "src/components", "src/theme.tsx"];
const HEX = /#[0-9a-f]{3,8}\b/gi;

function files(path: string): string[] {
  const full = join(__dirname, path);
  if (statSync(full).isFile()) return [full];
  return readdirSync(full).flatMap((name) => files(join(path, name)));
}

describe("no hard-coded colours outside the theme", () => {
  it("app/, src/components/ and theme.tsx use palette tokens only", () => {
    const hits = ROOTS.flatMap(files)
      .filter((file) => /\.tsx?$/.test(file) && !file.endsWith(".test.ts"))
      .flatMap((file) => [...readFileSync(file, "utf8").matchAll(HEX)].map((m) => `${relative(__dirname, file)}: ${m[0]}`));
    expect(hits).toEqual([]);
  });
});
