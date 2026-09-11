import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  CourseContentLoader,
  isLessonUnlocked as coreIsLessonUnlocked,
  sequentialContentNamer,
  splitCourseBundle,
  type CourseBundle,
  type WebCourseBootstrap,
  type WebCourseIndex,
} from "@aral/core";
import { api } from "./api";
import { kvGet, kvHas, kvSet, saveContentVersion } from "./storage";

/**
 * Course content, split into one lazily evaluated module per file
 * (OFF-01: shipped lessons play on first launch with no network). The binary
 * used to embed the whole 27 MB course as one JSON module that was parsed at
 * startup; now only a ~3 KB bootstrap is read eagerly, the unit index when
 * the course map renders, and a unit's exercises when a lesson opens.
 */
const shipped = require("@aral/content/native") as { // eslint-disable-line @typescript-eslint/no-require-imports
  bootstrap: WebCourseBootstrap;
  files: Record<string, () => unknown>;
};

const VERSION_KEY = "contentVersion";
const contentKey = (version: number, file: string) => `content:${version}:${file}`;

/**
 * A newer bundle downloaded through OFF-04 is split on device into the same
 * files and stored one row each in SQLite, so it is read on demand exactly
 * like shipped content. Applied on the next launch, never mid-session.
 */
function downloadedLoader(): CourseContentLoader | null {
  const version = kvGet<number>(VERSION_KEY);
  if (typeof version !== "number" || version <= shipped.bootstrap.version) return null;
  const bootstrap = kvGet<WebCourseBootstrap>(contentKey(version, "bootstrap"));
  if (!bootstrap || bootstrap.version !== version || bootstrap.id !== shipped.bootstrap.id) return null;
  return new CourseContentLoader(bootstrap, async (file) => {
    const row = kvGet<unknown>(contentKey(version, file));
    if (row === null) throw new Error("Downloaded content is incomplete.");
    return row;
  });
}

const shippedLoader = new CourseContentLoader(shipped.bootstrap, async (file) => {
  const read = shipped.files[file];
  if (!read) throw new Error("Content file is not part of this build.");
  return read();
});

// Pre-split builds stored the entire bundle in one 27 MB row; drop it without
// ever parsing it (kvHas checks existence only).
if (kvHas("bundle")) { kvSet("bundle", null); kvSet("bundleVersion", null); }

const loader: CourseContentLoader = downloadedLoader() ?? shippedLoader;

/** Metadata and tiers of the active course version — synchronous, tiny. */
export const course: WebCourseBootstrap = loader.bootstrap;

export const findLesson = (lessonId: string) => loader.findLesson(lessonId);
export const loadLesson = (lessonId: string) => loader.loadLesson(lessonId);
export const loadReview = (weakIds: string[]) => loader.loadReview(weakIds);
export const loadVocabulary = () => loader.loadVocabulary();
export const audioFor = (ref: string) => loader.audioFor(ref);
export const courseIndexNow = (): WebCourseIndex | null => loader.index;

/** Every recording the course references, for an explicit full download (online only). */
export async function audioCatalog(): Promise<Record<string, string>> {
  return (await api.manifest()).audio;
}

// --- index store: one shared read, subscribable so React re-renders on arrival ---
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function loadCourseIndex(): Promise<WebCourseIndex> {
  const pending = loader.loadIndex();
  void pending.then(() => { for (const listener of listeners) listener(); }, () => {});
  return pending;
}

/** The unit index for rendering: null until read, with a retryable error state. */
export function useCourseIndex(): { index: WebCourseIndex | null; error: boolean; retry: () => void } {
  const index = useSyncExternalStore(subscribe, () => loader.index, () => null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (loader.index) return;
    let active = true;
    setError(false);
    loadCourseIndex().catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [attempt]);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { index, error, retry };
}

/**
 * OFF-04: on launch (online) compare versions and store a newer bundle in the
 * background, split into per-file rows. Never blocks play; the new version is
 * used from the next launch so a running lesson is never swapped underneath.
 */
export async function refreshBundleIfNewer(): Promise<boolean> {
  try {
    const manifest = await api.manifest();
    if (manifest.version <= course.version) return false;
    const fresh = (await api.bundle(manifest.bundle)) as CourseBundle;
    if (!fresh || fresh.id !== course.id || fresh.version !== manifest.version || !Array.isArray(fresh.units)) return false;
    const split = splitCourseBundle(fresh, sequentialContentNamer());
    await saveContentVersion(fresh.version, split.bootstrap, split.files);
    return true;
  } catch {
    return false; // offline — keep playing the current content
  }
}

/**
 * Lessons unlock in order *within their difficulty tier*, and a tier opens
 * once the previous one is finished or the learner placed into it. Locked
 * until the index has been read. Callers must pass `unlockedTierIds` from
 * progress — omitting it silently locks every tier the learner jumped into.
 */
export function isLessonUnlocked(lessonId: string, completed: string[], unlockedTierIds: string[] = []): boolean {
  const index = loader.index;
  if (!index) return false;
  return coreIsLessonUnlocked(index.units, lessonId, completed, { tiers: index.tiers, unlockedTierIds });
}
