import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, findNodeHandle, type View } from "react-native";

// Known synchronously after the first query, so a view mounted later (the
// feedback sheet, per answer) starts in the right state instead of animating once.
let reducedNow = false;
void AccessibilityInfo.isReduceMotionEnabled().then((value) => { reducedNow = value; }, () => {});

/**
 * Tracks the OS "Reduce Motion" (iOS) / "Remove animations" (Android)
 * setting. Every animation in the app checks this and jump-cuts instead.
 */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(reducedNow);
  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled().then((value) => { reducedNow = value; if (active) setReduced(value); }, () => {});
    const subscription = AccessibilityInfo.addEventListener("reduceMotionChanged", (value) => { reducedNow = value; setReduced(value); });
    return () => { active = false; subscription.remove(); };
  }, []);
  return reduced;
}

/** Speak a status change to VoiceOver/TalkBack without moving focus. */
export function announce(message: string): void {
  if (message) AccessibilityInfo.announceForAccessibility(message);
}

/** Move screen-reader focus to a view once it has mounted (e.g. the feedback sheet). */
export function useFocusOnMount<T extends View>(enabled: boolean) {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (!enabled) return;
    const timer = setTimeout(() => {
      const node = ref.current ? findNodeHandle(ref.current) : null;
      if (node) AccessibilityInfo.setAccessibilityFocus(node);
    }, 250);
    return () => clearTimeout(timer);
  }, [enabled]);
  return ref;
}

/** The previous render's value. */
export function usePrevious<T>(value: T): T | undefined {
  const ref = useRef<T | undefined>(undefined);
  useEffect(() => { ref.current = value; }, [value]);
  return ref.current;
}
