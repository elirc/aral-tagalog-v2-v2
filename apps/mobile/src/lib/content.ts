import { isLessonUnlocked as coreIsLessonUnlocked, type CourseBundle, type Lesson } from "@aral/core";
import { api } from "./api";
import { kvGet, kvSet, kvSetAsync } from "./storage";

// The compiled bundle ships inside the app binary, so lessons work on first
// launch with no network (OFF-01). Newer bundles downloaded later win.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const shippedBundle = require("@aral/content/bundle") as CourseBundle;

/**
 * A downloaded bundle is a ~27 MB JSON string in SQLite. Parsing it on every
 * launch used to double startup cost even when it was *older* than what the
 * binary shipped — so the version is stored beside it and the row is only
 * parsed when it is actually newer. A stale row is dropped rather than read.
 */
const VERSION_KEY = "bundleVersion";
const BUNDLE_KEY = "bundle";

function loadActiveBundle(): CourseBundle {
  const cachedVersion = kvGet<number>(VERSION_KEY);
  if (typeof cachedVersion === "number" && cachedVersion > shippedBundle.version) {
    const cached = kvGet<CourseBundle>(BUNDLE_KEY);
    if (cached && cached.version === cachedVersion) return cached;
  }
  // superseded by the binary, or written by an older app without a version key
  if (cachedVersion !== null || kvGet<unknown>(BUNDLE_KEY) !== null) {
    kvSet(BUNDLE_KEY, null);
    kvSet(VERSION_KEY, null);
  }
  return shippedBundle;
}

let active: CourseBundle = loadActiveBundle();
// lessonId → position, built lazily on first lookup instead of scanning
// 2,850 units per call
let lessonIndex: Map<string, { unit: number; lesson: number }> | null = null;

function indexFor(bundle: CourseBundle): Map<string, { unit: number; lesson: number }> {
  if (lessonIndex) return lessonIndex;
  const map = new Map<string, { unit: number; lesson: number }>();
  bundle.units.forEach((unit, u) => unit.lessons.forEach((lesson, l) => map.set(lesson.id, { unit: u, lesson: l })));
  lessonIndex = map;
  return map;
}

export function getBundle(): CourseBundle {
  return active;
}

/**
 * OFF-04: on launch (online) compare versions and swap in a newer bundle in
 * the background. Never blocks play. The SQLite write is asynchronous so the
 * 27 MB row does not stall the JS thread while a lesson is running.
 */
export async function refreshBundleIfNewer(): Promise<boolean> {
  try {
    const manifest = await api.manifest();
    if (manifest.version <= active.version) return false;
    const fresh = (await api.bundle(manifest.bundle)) as CourseBundle;
    if (!fresh || fresh.version !== manifest.version || !Array.isArray(fresh.units)) return false;
    await kvSetAsync(BUNDLE_KEY, fresh);
    await kvSetAsync(VERSION_KEY, fresh.version);
    active = fresh;
    lessonIndex = null;
    return true;
  } catch {
    return false; // offline — keep playing the cached bundle
  }
}

export function findLesson(lessonId: string): { lesson: Lesson; unitTitle: string } | null {
  const position = indexFor(active).get(lessonId);
  if (!position) return null;
  const unit = active.units[position.unit]!;
  return { lesson: unit.lessons[position.lesson]!, unitTitle: unit.title };
}

/**
 * Lessons unlock in order *within their difficulty tier*, and a tier opens
 * once the previous one is finished or the learner placed into it. Callers
 * must pass `unlockedTierIds` from progress — omitting it silently locks every
 * tier the learner jumped into, and web would then show lessons mobile hides.
 */
export function isLessonUnlocked(
  lessonId: string,
  completed: string[],
  unlockedTierIds: string[] = [],
): boolean {
  return coreIsLessonUnlocked(active.units, lessonId, completed, {
    tiers: active.tiers,
    unlockedTierIds,
  });
}
