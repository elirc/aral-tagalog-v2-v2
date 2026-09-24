import type { ProgressEvent } from "@aral/core";

/**
 * Durable-write front for the SQLite outbox (M-03). A synchronous SQLite
 * write can throw (disk full, a locked database, a storage bug); before this,
 * the throw escaped a press handler (a fatal crash in release builds) or the
 * completion effect (the completion screen showed XP that was never
 * recorded). Now a failed batch stays in memory, in order, and is retried on
 * the next `add`/`flush`; callers never see the error.
 *
 * Retrying is safe: the outbox insert is `INSERT OR IGNORE` by event id and
 * the server de-duplicates by id (OFF-03), so an event lands exactly once.
 */
export interface WriteQueue {
  /** Queue events and try to write everything queued. True when all of it is now durable. */
  add(events: ProgressEvent[]): boolean;
  /** Retry queued writes. True when nothing is left in memory. */
  flush(): boolean;
  /** Events accepted but not yet durable, oldest first. */
  readonly pending: readonly ProgressEvent[];
}

export function createWriteQueue(
  write: (events: ProgressEvent[]) => void,
  onError: (error: unknown) => void = () => {},
): WriteQueue {
  let queued: ProgressEvent[] = [];

  const flush = (): boolean => {
    if (queued.length === 0) return true;
    const batch = queued;
    try {
      write(batch);
    } catch (error) {
      onError(error);
      return false;
    }
    // only drop what was written: `write` may have re-entered `add`
    queued = queued.filter((event) => !batch.includes(event));
    return queued.length === 0;
  };

  return {
    add(events) {
      const known = new Set(queued.map((event) => event.id));
      for (const event of events) {
        if (known.has(event.id)) continue;
        known.add(event.id);
        queued.push(event);
      }
      return flush();
    },
    flush,
    get pending() {
      return queued;
    },
  };
}
