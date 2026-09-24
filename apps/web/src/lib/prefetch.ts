/**
 * Idle prefetch of the one lesson the learner is most likely to open next
 * (WEB-17). This is not bulk link prefetching (removed on purpose — it
 * downloaded the course): the domain picks exactly one payload, via
 * `findNextLesson`, and the loader's shared unit promise means the real open
 * later awaits this request instead of making a second one.
 */

export interface NetworkInformationLike {
  saveData?: boolean;
  effectiveType?: string;
}

export interface PrefetchDeps {
  /** loads the lesson (and so its unit); the content loader shares in-flight/cached requests */
  load: (lessonId: string) => Promise<unknown>;
  idle: (callback: () => void) => number;
  cancelIdle: (handle: number) => void;
  /** navigator.connection when the browser has it; missing means "unknown, proceed" */
  connection?: NetworkInformationLike | null;
  /** ids already attempted in this page lifetime — never retried, so a tick cannot start a storm */
  attempted: Set<string>;
}

const SLOW = new Set(["slow-2g", "2g"]);

/** True when speculative downloads should be skipped for this connection. */
export function connectionForbidsPrefetch(connection?: NetworkInformationLike | null): boolean {
  if (!connection) return false; // Safari/Firefox expose nothing: treat as unknown and proceed
  return connection.saveData === true || (connection.effectiveType !== undefined && SLOW.has(connection.effectiveType));
}

/**
 * Schedule one idle prefetch of `lessonId`. Returns a cancel function (call it
 * on unmount). Failures are swallowed and not retried: the loader drops failed
 * promises, so the learner's real open simply tries again.
 */
export function schedulePrefetch(lessonId: string | null | undefined, deps: PrefetchDeps): () => void {
  if (!lessonId || deps.attempted.has(lessonId) || connectionForbidsPrefetch(deps.connection)) return () => {};
  let cancelled = false;
  const handle = deps.idle(() => {
    if (cancelled || deps.attempted.has(lessonId)) return;
    deps.attempted.add(lessonId);
    try {
      void deps.load(lessonId).catch(() => {});
    } catch {
      // a synchronous throw is as silent as a rejection
    }
  });
  return () => {
    cancelled = true;
    deps.cancelIdle(handle);
  };
}

/** Browser defaults: requestIdleCallback with a 4 s timeout, or a 1.5 s timer where it is missing. */
export function browserIdle(): Pick<PrefetchDeps, "idle" | "cancelIdle" | "connection"> {
  const w = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    cancelIdleCallback?: (handle: number) => void;
  };
  const connection = (navigator as Navigator & { connection?: NetworkInformationLike }).connection ?? null;
  if (w.requestIdleCallback && w.cancelIdleCallback) {
    const ric = w.requestIdleCallback.bind(w);
    const cic = w.cancelIdleCallback.bind(w);
    return { idle: (cb) => ric(cb, { timeout: 4000 }), cancelIdle: (h) => cic(h), connection };
  }
  return { idle: (cb) => window.setTimeout(cb, 1500), cancelIdle: (h) => window.clearTimeout(h), connection };
}
