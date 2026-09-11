import { createHash } from "node:crypto";
import { splitCourseBundle, type CourseBundle } from "@aral/core";

/**
 * Split content for the web app and the shipped mobile content: content-hashed
 * filenames so unchanged payloads keep their URL (immutable caching). The split
 * itself lives in core (`splitCourseBundle`) so the mobile app can apply the
 * same shape to a bundle it downloads.
 */
export function buildWebAssets(bundle: CourseBundle) {
  return splitCourseBundle(bundle, (kind, json) => `${kind}-${createHash("sha256").update(json).digest("hex").slice(0, 20)}.json`);
}

/** The API validates rewards without parsing or retaining exercise bodies. */
export function buildSyncCatalog(bundle: CourseBundle) {
  return {
    id: bundle.id, version: bundle.version,
    lessons: bundle.units.flatMap((unit) => unit.lessons.map((lesson) => ({
      id: lesson.id, xp: lesson.xp, exerciseCount: lesson.exercises.length,
    }))),
  };
}
