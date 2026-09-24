import { useRef } from "react";

/** `prev` when it holds the same items in the same order as `next`, else `next`. */
export function stableArray<T>(prev: T[] | undefined, next: T[]): T[] {
  if (prev === next) return prev;
  if (!prev || prev.length !== next.length) return next;
  for (let i = 0; i < next.length; i++) if (!Object.is(prev[i], next[i])) return next;
  return prev;
}

/**
 * Keeps an array's identity while its contents do not change. The progress
 * provider re-derives state every 30 s (hearts regenerate, days roll over),
 * handing out new `completedLessonIds` arrays with the same ids — which
 * invalidated every memo on the course map keyed on them.
 */
export function useStableArray<T>(next: T[]): T[] {
  const ref = useRef<T[] | undefined>(undefined);
  const value = stableArray(ref.current, next);
  ref.current = value;
  return value;
}
