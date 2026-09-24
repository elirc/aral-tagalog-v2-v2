"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { shouldMoveFocus } from "@/lib/route-focus";

/**
 * After a client-side navigation, move focus to the new page's
 * `<main id="main-content" tabIndex={-1}>` so the next Tab continues from the
 * top of the new page. Next's built-in route announcer speaks the title; see
 * lib/route-focus.ts for why this component adds no live region.
 */
export function RouteFocus() {
  const pathname = usePathname();
  const prev = useRef<string | null>(null);
  useEffect(() => {
    const move = shouldMoveFocus(prev.current, pathname);
    prev.current = pathname;
    if (!move) return;
    // after the new route has painted its main region
    const frame = requestAnimationFrame(() => {
      const main = document.getElementById("main-content");
      if (main && !main.contains(document.activeElement)) main.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [pathname]);
  return null;
}
