"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { isLessonUnlocked as unlockedInUnits, type WebCourseBootstrap, type WebCourseIndex } from "@aral/core";
import bootstrap from "@aral/content/web-bootstrap";
import { CourseContentLoader, fetchContentJson } from "./content-loader";

/**
 * Only the bootstrap — course metadata, tiers and the hashed filenames of the
 * real payloads — is compiled into the browser bundle. The unit index (every
 * unit and lesson title, ~2 MB) is fetched once at runtime and cached
 * immutably; importing it used to make every learning route ship 2 MB of
 * JavaScript before a single pixel painted. Exercise bodies arrive per unit
 * on demand, exactly as before.
 */
export const course = bootstrap as WebCourseBootstrap;
export const contentLoader = new CourseContentLoader(course, fetchContentJson);
export const findLesson = (lessonId: string) => contentLoader.findLesson(lessonId);
export const loadLesson = (lessonId: string) => contentLoader.loadLesson(lessonId);
export const loadReview = (weakIds: string[]) => contentLoader.loadReview(weakIds);
export const loadVocabulary = () => contentLoader.loadVocabulary();

// --- index store: one shared load, subscribable so React re-renders on arrival ---
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
function readIndex(): WebCourseIndex | null { return contentLoader.index; }
function readServerIndex(): WebCourseIndex | null { return null; }

/** Start (or join) the index download; resolves with the index and wakes every subscriber. */
export function loadCourseIndex(): Promise<WebCourseIndex> {
  const pending = contentLoader.loadIndex();
  void pending.then(() => { for (const listener of listeners) listener(); }, () => {});
  return pending;
}

/** The loaded index, or null before it arrives — for code that runs only after a page has gated on it. */
export const courseIndexNow = (): WebCourseIndex | null => contentLoader.index;

/**
 * The unit index for rendering: null while downloading, with a retryable
 * error state. Pages gate on `index` the way they already gate on `ready`.
 */
export function useCourseIndex(): { index: WebCourseIndex | null; error: boolean; retry: () => void } {
  const index = useSyncExternalStore(subscribe, readIndex, readServerIndex);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (contentLoader.index) return;
    let active = true;
    setError(false);
    loadCourseIndex().catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [attempt]);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { index, error, retry };
}

/** Unlock check against the loaded index; locked (false) until the index has arrived. */
export function isLessonUnlocked(lessonId: string, completed: string[], unlockedTierIds: string[] = []): boolean {
  const index = contentLoader.index;
  if (!index) return false;
  return unlockedInUnits(index.units, lessonId, completed, { tiers: index.tiers, unlockedTierIds });
}
