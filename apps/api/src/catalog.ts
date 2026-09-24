import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { lessonXp } from "@aral/core";
import { env } from "./env";
import type { CatalogLesson, LessonCatalog } from "./sync-validation";

// Sync only needs authored XP and exercise counts. The compiler validates the
// complete course and emits this small projection so API cold starts do not
// parse or retain every exercise, translation, vocabulary entry and audio path.
const manifestSchema = z.object({
  courseId: z.literal("en-tl"),
  version: z.number().int().positive(),
  bundle: z.string().regex(/^course_en_tl_v\d+\.json$/),
});
// Zod checks the envelope only. Running a z.object schema over ~11k lessons
// cost ~1 s of every cold start (on Vercel, inside the first request), so the
// entries are checked by parseCatalogLesson below instead.
const catalogSchema = z.object({
  id: z.literal("en-tl"),
  version: z.number().int().positive(),
  lessons: z.array(z.unknown()).min(1),
});

/**
 * Hand validation reproducing, rule for rule, the schema this replaced:
 *   z.object({ id: z.string().min(1),
 *              xp: z.number().finite().nonnegative().default(0),
 *              exerciseCount: z.number().int().positive() })
 * Unknown fields are dropped (the result is built explicitly). catalog.test.ts
 * keeps that schema as an oracle and fuzzes both against each other.
 */
export function parseCatalogLesson(raw: unknown, index: number): CatalogLesson {
  const fail = (why: string): never => {
    throw new Error(`sync_catalog lesson ${index}: ${why}`);
  };
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return fail("not an object");
  const entry = raw as Record<string, unknown>;
  const { id, exerciseCount } = entry;
  const xp = entry.xp === undefined ? 0 : entry.xp;
  if (typeof id !== "string" || id.length < 1) return fail("id must be a non-empty string");
  if (typeof xp !== "number" || !Number.isFinite(xp) || xp < 0) return fail("xp must be a finite number >= 0");
  if (typeof exerciseCount !== "number" || !Number.isInteger(exerciseCount) || exerciseCount <= 0)
    return fail("exerciseCount must be a positive integer");
  return { id, xp, exerciseCount };
}

export function readCatalog(contentDir: string): LessonCatalog {
  const manifest = manifestSchema.parse(JSON.parse(readFileSync(join(contentDir, "manifest.json"), "utf8")));
  const compact = catalogSchema.parse(JSON.parse(readFileSync(join(contentDir, "sync_catalog.json"), "utf8")));
  // every entry is validated before the version and duplicate checks, the
  // order the whole-object schema imposed
  const lessons = compact.lessons.map(parseCatalogLesson);
  if (compact.version !== manifest.version || manifest.bundle !== `course_en_tl_v${manifest.version}.json`) {
    throw new Error("content manifest and catalog versions differ");
  }
  const lessonById = new Map<string, CatalogLesson>();
  let maxAuthoredXp = 0;
  for (const lesson of lessons) {
    if (lessonById.has(lesson.id)) throw new Error("content contains duplicate lesson ids");
    lessonById.set(lesson.id, lesson);
    maxAuthoredXp = Math.max(maxAuthoredXp, lessonXp(lesson, true));
  }
  return { lessonById, maxAuthoredXp };
}

function loadCatalog(): LessonCatalog | null {
  try {
    return readCatalog(env.contentDir);
  } catch (error) {
    if (!env.isDevelopment) throw new Error("Compiled content is missing or invalid; run pnpm content:build before starting the API", { cause: error });
    console.warn("Compiled content is unavailable; run pnpm content:build. Readiness will return 503.");
    return null;
  }
}

export const catalog = loadCatalog();
