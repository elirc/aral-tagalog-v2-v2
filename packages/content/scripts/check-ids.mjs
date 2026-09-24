#!/usr/bin/env node
/**
 * Progress-id stability check for a content release.
 *
 *   node packages/content/scripts/check-ids.mjs <baseline sync_catalog.json> [next sync_catalog.json]
 *
 * Saved progress, review queues and the API's XP clamp all key on lesson and
 * exercise ids. Generated exercise ids are positional (`<lessonId>-ex<n>`), so
 * a lesson that keeps its id, its exercise count and its xp keeps every
 * exercise id too. Fails (exit 1) when any baseline lesson is missing or
 * changed, or when the version was not bumped.
 */
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const [baselinePath, nextPath = join(here, "..", "dist", "sync_catalog.json")] = process.argv.slice(2);
if (!baselinePath) {
  console.error("usage: node scripts/check-ids.mjs <baseline sync_catalog.json> [next sync_catalog.json]");
  process.exit(2);
}

const base = JSON.parse(readFileSync(resolve(baselinePath), "utf8"));
const next = JSON.parse(readFileSync(resolve(nextPath), "utf8"));
const byId = new Map(next.lessons.map((lesson) => [lesson.id, lesson]));

const missing = [];
const changed = [];
let exercises = 0;
for (const lesson of base.lessons) {
  exercises += lesson.exerciseCount;
  const now = byId.get(lesson.id);
  if (!now) missing.push(lesson.id);
  else if (now.exerciseCount !== lesson.exerciseCount || now.xp !== lesson.xp)
    changed.push({ id: lesson.id, before: { xp: lesson.xp, exerciseCount: lesson.exerciseCount }, after: { xp: now.xp, exerciseCount: now.exerciseCount } });
}
const nextExercises = next.lessons.reduce((n, lesson) => n + lesson.exerciseCount, 0);

console.log(`baseline v${base.version}: ${base.lessons.length} lessons / ${exercises} exercises`);
console.log(`next     v${next.version}: ${next.lessons.length} lessons / ${nextExercises} exercises`);
console.log(`missing lessons: ${missing.length}; lessons with changed exercise count or xp: ${changed.length}`);

let failed = false;
if (missing.length || changed.length) {
  failed = true;
  if (missing.length) console.error("missing:", missing.slice(0, 20));
  if (changed.length) console.error("changed:", JSON.stringify(changed.slice(0, 20), null, 1));
}
if (!(next.version > base.version)) {
  failed = true;
  console.error(`version not bumped (baseline ${base.version}, next ${next.version})`);
}
if (failed) process.exit(1);
console.log(`✓ every baseline lesson id and all ${exercises} exercise ids are still present`);
