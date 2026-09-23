import { sequentialContentNamer, splitCourseBundle, type CourseBundle, type WebCourseBootstrap } from "@aral/core";

/**
 * - `current`: the server has nothing newer than the version in use.
 * - `offline`: the manifest could not be fetched (no network, API down) — silent.
 * - `updated`: a newer version is stored and will be used from the next launch.
 * - `failed`: the server has a newer version but downloading or storing it
 *   failed (or failed recently and is waiting out the retry delay).
 */
export type ContentUpdateStatus = "idle" | "checking" | "current" | "offline" | "updated" | "failed";
export interface ContentUpdate { status: ContentUpdateStatus; version: number | null }

/** After a failed download, wait this long before spending data on another (M-02, metered links). */
export const CONTENT_RETRY_AFTER_MS = 6 * 60 * 60 * 1000;

export interface ContentUpdaterDeps {
  /** The version in use this launch. */
  current: { id: string; version: number };
  fetchManifest: () => Promise<{ version: number; bundle: string }>;
  fetchBundle: (name: string) => Promise<unknown>;
  save: (version: number, bootstrap: WebCourseBootstrap, files: Map<string, string>) => Promise<void>;
  /** Resolves once launch-time pruning is done, so it can't delete fresh rows. */
  ready: Promise<void>;
  failedAt: { get: () => number | null; set: (at: number | null) => void };
  now: () => number;
}

/**
 * OFF-04 content update as a subscribable store. `run()` does its work at
 * most once per updater (one per process): a remounted layout or a second
 * caller gets the same promise instead of a second 27 MB download.
 */
export function createContentUpdater(deps: ContentUpdaterDeps) {
  let state: ContentUpdate = { status: "idle", version: null };
  let running: Promise<ContentUpdate> | null = null;
  const listeners = new Set<() => void>();

  const publish = (next: ContentUpdate): ContentUpdate => {
    state = next;
    for (const listener of listeners) listener();
    return next;
  };

  const rememberFailure = (at: number | null) => {
    try { deps.failedAt.set(at); } catch { /* best effort: only delays or hastens a retry */ }
  };

  async function check(): Promise<ContentUpdate> {
    publish({ status: "checking", version: null });
    let manifest: { version: number; bundle: string };
    try {
      manifest = await deps.fetchManifest();
    } catch {
      return publish({ status: "offline", version: null }); // keep playing the current content
    }
    if (!manifest || typeof manifest.version !== "number" || manifest.version <= deps.current.version)
      return publish({ status: "current", version: deps.current.version });

    let lastFailure: number | null = null;
    try { lastFailure = deps.failedAt.get(); } catch { /* unreadable: just try */ }
    const since = typeof lastFailure === "number" ? deps.now() - lastFailure : Infinity;
    if (since >= 0 && since < CONTENT_RETRY_AFTER_MS) return publish({ status: "failed", version: manifest.version });

    try {
      let fresh = (await deps.fetchBundle(manifest.bundle)) as CourseBundle | null;
      if (!fresh || fresh.id !== deps.current.id || fresh.version !== manifest.version || !Array.isArray(fresh.units))
        throw new Error("The downloaded course does not match its manifest.");
      const version = fresh.version;
      const { bootstrap, files } = splitCourseBundle(fresh, sequentialContentNamer());
      fresh = null; // release the parsed 27 MB object graph before the long write
      await deps.ready;
      await deps.save(version, bootstrap, files);
      rememberFailure(null);
      return publish({ status: "updated", version });
    } catch {
      rememberFailure(deps.now());
      return publish({ status: "failed", version: manifest.version });
    }
  }

  return {
    run(): Promise<ContentUpdate> {
      running ??= check();
      return running;
    },
    get: (): ContentUpdate => state,
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}
