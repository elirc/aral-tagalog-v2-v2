import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { InteractionManager } from "react-native";
import {
  CourseContentLoader,
  isLessonUnlocked as coreIsLessonUnlocked,
  type WebCourseBootstrap,
  type WebCourseIndex,
} from "@aral/core";
import { api } from "./api";
import { createContentUpdater, type ContentUpdate } from "./content-update";
import {
  activeContentVersion,
  kvGet,
  kvHas,
  kvSet,
  pruneContentVersions,
  readContentFile,
  saveContentVersion,
} from "./storage";

export type { ContentUpdate, ContentUpdateStatus } from "./content-update";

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

/**
 * The 1.8 MB unit index is parsed on the JS thread (a Hermes module factory,
 * or JSON.parse of a SQLite row). Let a running screen transition finish
 * first so the parse doesn't land in the middle of it (M-07).
 */
function afterInteractions(): Promise<void> {
  return new Promise((resolve) => { InteractionManager.runAfterInteractions(() => resolve()); });
}

/**
 * A newer version downloaded through OFF-04 is split on device into the same
 * files and stored one row each in SQLite, so it is read on demand exactly
 * like shipped content. Chosen once, here, at launch: a version downloaded
 * during this session is used from the next launch, never mid-session, and
 * the rows of the version in use are never deleted while it runs.
 */
function downloadedLoader(): { loader: CourseContentLoader; version: number } | null {
  let active: ReturnType<typeof activeContentVersion>;
  try {
    active = activeContentVersion(shipped.bootstrap.version, shipped.bootstrap.id);
  } catch {
    return null; // an unreadable store must never stop shipped lessons from playing
  }
  if (!active) return null;
  const { version } = active;
  const bootstrap = active.bootstrap as WebCourseBootstrap;
  const loader = new CourseContentLoader(bootstrap, async (file) => {
    if (file === bootstrap.indexFile) await afterInteractions();
    const row = await readContentFile(version, file);
    if (row === null) throw new Error("Downloaded content is incomplete.");
    return row;
  });
  return { loader, version };
}

const shippedLoader = new CourseContentLoader(shipped.bootstrap, async (file) => {
  const read = shipped.files[file];
  if (!read) throw new Error("Content file is not part of this build.");
  if (file === shipped.bootstrap.indexFile) await afterInteractions();
  return read();
});

// Pre-split builds stored the entire bundle in one 27 MB row; drop it without
// ever parsing it (kvHas checks existence only).
if (kvHas("bundle")) { kvSet("bundle", null); kvSet("bundleVersion", null); }

const downloaded = downloadedLoader();
const loader: CourseContentLoader = downloaded?.loader ?? shippedLoader;

/**
 * After the first render, drop every stored version except the one in use:
 * superseded and partial downloads, versions an app update overtook (M-08),
 * and the previous kv layout's rows. A download waits for this to finish, so
 * the prune can never delete rows a new download has just written.
 */
const pruned: Promise<void> = new Promise<void>((resolve) => { setTimeout(resolve, 0); })
  .then(() => pruneContentVersions(downloaded ? [downloaded.version] : []))
  .catch(() => {});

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

// --- OFF-04 content updates ---

const updater = createContentUpdater({
  current: { id: course.id, version: course.version },
  fetchManifest: () => api.manifest(),
  fetchBundle: (name) => api.bundle(name),
  save: saveContentVersion,
  ready: pruned,
  failedAt: { get: () => kvGet<number>("contentUpdateFailedAt"), set: (at) => kvSet("contentUpdateFailedAt", at) },
  now: () => Date.now(),
});

/**
 * OFF-04: on launch (online) compare versions and store a newer bundle in the
 * background, split into per-file rows. Never blocks play; the new version is
 * used from the next launch so a running lesson is never swapped underneath.
 * At most once per process.
 */
export const refreshBundleIfNewer = (): Promise<ContentUpdate> => updater.run();

/** This launch's content-update result, for the "restart to use new lessons" notice. */
export function useContentUpdate(): ContentUpdate {
  return useSyncExternalStore(updater.subscribe, updater.get, updater.get);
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
