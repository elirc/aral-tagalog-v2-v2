"use client";

import { useEffect } from "react";
import { loadLesson } from "./content";
import { browserIdle, schedulePrefetch } from "./prefetch";

/** Page-lifetime record of prefetch attempts, shared by the course map and the completion screen. */
const attempted = new Set<string>();

/** Prefetch `lessonId`'s unit while idle. Pass null to do nothing (e.g. mid-session). */
export function usePrefetchLesson(lessonId: string | null | undefined): void {
  useEffect(() => {
    if (!lessonId) return;
    return schedulePrefetch(lessonId, { load: loadLesson, attempted, ...browserIdle() });
  }, [lessonId]);
}
