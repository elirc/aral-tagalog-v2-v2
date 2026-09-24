/**
 * `Retry-After` handling (WEB-12). The API's rate limiter sends the header on
 * every 429 as delta-seconds; RFC 9110 also allows an HTTP-date. Anything we
 * cannot read is treated as absent so callers fall back to generic wording.
 */

/**
 * Ceiling for any server- or proxy-provided wait. A misconfigured or hostile
 * proxy must not be able to disable the login form (or pause sync) for an
 * hour; five minutes is longer than any limit window the API uses.
 */
export const MAX_RETRY_AFTER_SECONDS = 300;

const clamp = (seconds: number) => Math.min(MAX_RETRY_AFTER_SECONDS, Math.max(1, Math.ceil(seconds)));

/** Seconds to wait, clamped to [1, MAX_RETRY_AFTER_SECONDS]; undefined when absent or unreadable. */
export function parseRetryAfter(header: string | null | undefined, now: number = Date.now()): number | undefined {
  const value = header?.trim();
  if (!value) return undefined;
  // delta-seconds (digits; also tolerate a decimal or exponent a proxy may emit)
  if (/^\d+(\.\d+)?(e\+?\d+)?$/i.test(value)) {
    const seconds = Number(value);
    return Number.isFinite(seconds) ? clamp(seconds) : MAX_RETRY_AFTER_SECONDS;
  }
  // HTTP-date: must look like one ("Wed, 21 Oct 2026 07:28:00 GMT") — Date.parse
  // alone would read "-5" as the year -5
  if (!/[a-z]{3}/i.test(value) || !/\d{4}/.test(value)) return undefined;
  const at = Date.parse(value);
  if (!Number.isFinite(at)) return undefined;
  return clamp((at - now) / 1000);
}

/** Human wording for a wait: "45 s", "about a minute", "3 min". */
export function formatWait(seconds: number): string {
  if (seconds < 60) return `${Math.max(1, Math.ceil(seconds))} s`;
  if (seconds < 90) return "about a minute";
  return `${Math.round(seconds / 60)} min`;
}

/** Whether a sync may run now, given the time before which the server asked us to wait. */
export function shouldSync(now: number, retryAt: number | null): boolean {
  return retryAt === null || now >= retryAt;
}
