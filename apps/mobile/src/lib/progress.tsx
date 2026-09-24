import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { AppState } from "react-native";
import { reduceEvents, type ProgressEvent, type UserProgress } from "@aral/core";
import { api, type AuthTokens, type AuthUser } from "./api";
import { commitSync, kvGet, kvSet, outboxAdd, outboxAll, switchUser } from "./storage";
import { ProgressSyncWorker } from "./sync-worker";
import { createWriteQueue } from "./write-queue";

/** Progress = the last server baseline plus the durable SQLite outbox. */
export function deviceTz(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

interface ProgressContextValue {
  progress: UserProgress;
  user: AuthUser | null;
  /** Records events; never throws. A failed write is kept and retried (M-03). */
  addEvents: (events: ProgressEvent[]) => void;
  adoptAuth: (tokens: AuthTokens) => Promise<void>;
  logout: () => void;
  syncNow: () => Promise<void>;
  pendingCount: number;
  /** Events accepted but not yet on disk because storage failed; retried every 30 s and before sync. */
  unsavedCount: number;
  /** Advances every 30 s so hearts/streak re-render without re-reducing progress. */
  clock: number;
  /** Refresh token was rejected; local progress is retained until login. */
  needsRelogin: boolean;
}

const ProgressContext = createContext<ProgressContextValue | null>(null);

export function ProgressProvider({ children }: { children: ReactNode }) {
  const [outbox, setOutbox] = useState<ProgressEvent[]>(() => outboxAll());
  const [baseline, setBaseline] = useState<UserProgress | null>(() => kvGet<UserProgress>("baseline"));
  const [auth, setAuth] = useState<AuthTokens | null>(() => kvGet<AuthTokens>("auth"));
  const [needsRelogin, setNeedsRelogin] = useState(false);
  const [clock, setClock] = useState(() => Date.now());
  const [queue] = useState(() => createWriteQueue(outboxAdd, (error) => {
    if (__DEV__) console.warn("Progress write failed; will retry", error);
  }));
  const [unsaved, setUnsaved] = useState<readonly ProgressEvent[]>([]);
  const flushQueue = useCallback(() => {
    if (queue.pending.length === 0) return;
    queue.flush();
    setUnsaved([...queue.pending]);
    setOutbox(outboxAll());
  }, [queue]);
  const [worker] = useState(() => new ProgressSyncWorker({
    auth,
    api,
    timeZone: deviceTz,
    storage: {
      outboxAll,
      saveAuth: (tokens) => kvSet("auth", tokens),
      commitSync,
      switchUser,
    },
    onAuth: setAuth,
    onNeedsRelogin: setNeedsRelogin,
    onSynced: (serverProgress) => {
      setBaseline(serverProgress);
      setOutbox(outboxAll());
    },
    onSessionChanged: ({ baseline: restored, events }) => {
      setBaseline(restored);
      setOutbox(events);
    },
  }));

  const syncNow = useCallback(() => {
    flushQueue();
    return worker.syncNow();
  }, [worker, flushQueue]);
  const adoptAuth = useCallback((tokens: AuthTokens) => worker.adoptAuth(tokens), [worker]);
  const logout = useCallback(() => worker.logout(), [worker]);

  useEffect(() => {
    const timer = setInterval(() => {
      setClock(Date.now());
      flushQueue();
      // A failed debounce used to leave events stuck until the next app launch.
      if (AppState.currentState === "active" && outboxAll().length > 0) void syncNow();
    }, 30_000);
    return () => clearInterval(timer);
  }, [syncNow, flushQueue]);

  // Only re-reduce when events change (M-05). reduceEvents reads `now` for
  // future-timestamp clamping and the hearts snapshot; screens regenerate
  // hearts from `Date.now()` on every render, which the 30 s clock drives.
  // Unsaved events are overlaid so the UI never shows progress going backwards.
  const progress = useMemo(
    () => reduceEvents(unsaved.length ? [...outbox, ...unsaved] : outbox, deviceTz(), Date.now(), baseline ?? undefined),
    [outbox, unsaved, baseline],
  );

  const addEvents = useCallback((events: ProgressEvent[]) => {
    queue.add(events);
    setUnsaved([...queue.pending]);
    try {
      setOutbox(outboxAll());
    } catch {
      // unreadable right now; the next sync or flush refreshes it
    }
  }, [queue]);

  useEffect(() => {
    if (!auth || outbox.length === 0) return;
    const timer = setTimeout(() => void syncNow(), 2000);
    return () => clearTimeout(timer);
  }, [auth, outbox, syncNow]);

  useEffect(() => {
    void syncNow();
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") void syncNow();
    });
    return () => subscription.remove();
  }, [syncNow]);

  const value = useMemo(
    () => ({
      progress,
      user: auth?.user ?? null,
      addEvents,
      adoptAuth,
      logout,
      syncNow,
      pendingCount: outbox.length + unsaved.length,
      unsavedCount: unsaved.length,
      needsRelogin,
      clock,
    }),
    [progress, auth, addEvents, adoptAuth, logout, syncNow, outbox.length, unsaved.length, needsRelogin, clock],
  );

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}

export function useProgress(): ProgressContextValue {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error("useProgress must be used inside ProgressProvider");
  return ctx;
}

export function newEventId(): string {
  // RN Hermes has crypto.randomUUID on new arch; fall back just in case.
  const c = globalThis.crypto as Crypto | undefined;
  return c?.randomUUID
    ? c.randomUUID()
    : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (ch) => {
        const r = (Math.random() * 16) | 0;
        return (ch === "x" ? r : (r & 0x3) | 0x8).toString(16);
      });
}
