/**
 * Streaks roll over at local midnight in the user's IANA timezone (GAM-02).
 * Days are compared as "YYYY-MM-DD" keys computed in that timezone.
 */
export interface StreakState {
  count: number;
  /** local day key of the last counted completion, e.g. "2026-07-09" */
  lastDay: string | null;
}

export const emptyStreak: StreakState = { count: 0, lastDay: null };

/** Is `tz` an IANA timezone this runtime can actually format in? */
export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

/**
 * Day-key formatters, one per zone string. Constructing an Intl.DateTimeFormat
 * costs ~70x more than formatting with one, and every lesson_completed event
 * in a fold needs a day key, so an uncached localDayKey dominated /me and
 * /sync CPU for long streams. `format` is stateless, so sharing is safe. A
 * zone that fails to construct caches the UTC formatter under its own key, so
 * an invalid stored zone keeps the UTC fallback without retrying the throw.
 * Bounded (oldest evicted) — zones come from users.tz or the device, so a
 * handful are live at once.
 */
const DAY_KEY_FORMATTERS_KEPT = 64;
const dayKeyFormatters = new Map<string, Intl.DateTimeFormat>();

// en-CA formats as YYYY-MM-DD
const makeDayKeyFormatter = (tz: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" });

function dayKeyFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = dayKeyFormatters.get(timeZone);
  if (formatter) return formatter;
  try {
    formatter = makeDayKeyFormatter(timeZone);
  } catch {
    // A bad stored timezone must not make progress underivable (it would 500
    // every /me and /sync for that user until repaired) — UTC beats a crash.
    formatter = dayKeyFormatter("UTC");
  }
  if (dayKeyFormatters.size >= DAY_KEY_FORMATTERS_KEPT)
    dayKeyFormatters.delete(dayKeyFormatters.keys().next().value!);
  dayKeyFormatters.set(timeZone, formatter);
  return formatter;
}

/** Local calendar day for a timestamp in an IANA timezone (UTC for an invalid zone). */
export function localDayKey(timestampMs: number, timeZone: string): string {
  // a non-string zone from an untyped caller means "runtime default" to
  // Intl, which can change under us — keep the uncached behaviour for it
  if (typeof timeZone !== "string") return uncachedLocalDayKey(timestampMs, timeZone);
  const date = new Date(timestampMs);
  try {
    return dayKeyFormatter(timeZone).format(date);
  } catch {
    // only an invalid timestamp gets here; the UTC attempt rethrows the same
    // RangeError the uncached implementation did
    return dayKeyFormatter("UTC").format(date);
  }
}

function uncachedLocalDayKey(timestampMs: number, timeZone: string): string {
  try {
    return makeDayKeyFormatter(timeZone).format(new Date(timestampMs));
  } catch {
    return makeDayKeyFormatter("UTC").format(new Date(timestampMs));
  }
}

function dayNumber(dayKey: string): number {
  const [y, m, d] = dayKey.split("-").map(Number);
  return Math.floor(Date.UTC(y!, m! - 1, d!) / 86_400_000);
}

/** Update the streak for a lesson completed on `dayKey` (device-local day). */
export function applyCompletionDay(s: StreakState, dayKey: string): StreakState {
  if (s.lastDay === null) return { count: 1, lastDay: dayKey };
  const diff = dayNumber(dayKey) - dayNumber(s.lastDay);
  if (diff <= 0) return s; // same day (or out-of-order sync) — already counted
  if (diff === 1) return { count: s.count + 1, lastDay: dayKey };
  return { count: 1, lastDay: dayKey }; // gap — streak resets
}

/** A streak is shown as alive if the last counted day is today or yesterday. */
export function isStreakAlive(s: StreakState, todayKey: string): boolean {
  if (s.lastDay === null) return false;
  return dayNumber(todayKey) - dayNumber(s.lastDay) <= 1;
}

/** Streak count to display right now (0 once a day has been missed). */
export function displayStreak(s: StreakState, todayKey: string): number {
  return isStreakAlive(s, todayKey) ? s.count : 0;
}
