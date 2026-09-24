import { stat } from "node:fs/promises";
import { existsSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const web = resolve(root, "apps/web");
const traceFile = resolve(web, ".next/server/pages/api/[[...path]].js.nft.json");
const trace = JSON.parse(readFileSync(traceFile, "utf8"));
const files = new Set(trace.files.map((file) => resolve(dirname(traceFile), file)));
const manifestFile = resolve(web, "public/_course/manifest.json");
const manifest = JSON.parse(readFileSync(manifestFile, "utf8"));
assert(files.has(manifestFile), "Vercel API trace must include the course manifest");
assert(files.has(resolve(web, "public/_course/sync_catalog.json")), "Vercel API trace must include the compact reward catalog");
const fullCourseFiles = [...files].filter((file) => /^course_.*\.json$/i.test(basename(file)));
assert(fullCourseFiles.length === 0, "Full course JSON must stay out of the API trace: " + fullCourseFiles.slice(0, 3).join(", "));
for (const directory of ["web", "audio"]) {
  const staticDirectory = resolve(web, "public/_course", directory) + sep;
  assert([...files].every((file) => !file.startsWith(staticDirectory)), "Static " + directory + " assets must stay out of the API trace");
}
assert(existsSync(resolve(web, "public/_course", manifest.bundle)), "Native full-course updates must remain available as static assets");
assert([...files].some((file) => /argon2.*\.node$/.test(file)), "Vercel API must include native password hashing");
// Bound filesystem concurrency while sizing larger function traces.
const tracedFiles = [...files];
let bytes = 0;
for (let offset = 0; offset < tracedFiles.length; offset += 32) {
  const sizes = await Promise.all(tracedFiles.slice(offset, offset + 32).map(async (file) => {
    try {
      return (await stat(file)).size;
    } catch (error) {
      if (error?.code === "ENOENT") return 0;
      throw error;
    }
  }));
  bytes += sizes.reduce((sum, size) => sum + size, 0);
}
assert(bytes < 250 * 1024 * 1024, "Vercel function trace exceeds the 250 MB uncompressed limit");
console.log(`Verified Vercel API trace: ${(bytes / 1024 / 1024).toFixed(1)} MB, content and password hashing included.`);

// A full curriculum import once made every learning route ship 26 MB of JS;
// importing just the unit index still cost 2.15 MB. Only a ~3 KB bootstrap is
// bundled now (the index is a fetched, immutable file), so the budget is tight
// on purpose: a route that imports course data again fails here. Every app
// route is measured, not a hard-coded list, so a new page cannot slip past.
// Round 2 (Sept 2026): lowered from 640 KB. The worst route was ~409 KB over a
// ~343 KB React/Next floor, so 512 KB keeps ~100 KB of headroom and still
// fails a regression a quarter of that size.
const JS_BUDGET_BYTES = 512 * 1024;
const appManifest = JSON.parse(readFileSync(resolve(web, ".next/app-build-manifest.json"), "utf8"));
const routes = Object.keys(appManifest.pages).filter((route) => route.endsWith("/page")).sort();
assert(routes.includes("/page") && routes.includes("/lesson/[lessonId]/page"), "Missing app route build manifest entries");
for (const route of routes) {
  const chunks = new Set([...(appManifest.pages["/layout"] ?? []), ...(appManifest.pages[route] ?? [])]);
  const initialJs = [...chunks].filter((file) => file.endsWith(".js")).reduce((sum, file) => sum + statSync(resolve(web, ".next", file)).size, 0);
  assert(initialJs < JS_BUDGET_BYTES, "Initial route JavaScript exceeds the " + (JS_BUDGET_BYTES / 1024) + " KB loading budget: " + route + " (" + (initialJs / 1024).toFixed(0) + " KB)");
  console.log("Verified initial JS budget " + route + ": " + (initialJs / 1024).toFixed(0) + " KB");
}
