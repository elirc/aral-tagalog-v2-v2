import { describe, expect, it } from "vitest";
import {
  applyCompletionDay,
  displayStreak,
  emptyStreak,
  isStreakAlive,
  isValidTimeZone,
  localDayKey,
} from "./streak";

describe("streak", () => {
  it("computes local day keys per timezone", () => {
    // 2026-07-09 03:00 UTC = July 8 in Los Angeles, July 9 in Manila
    const t = Date.UTC(2026, 6, 9, 3, 0, 0);
    expect(localDayKey(t, "America/Los_Angeles")).toBe("2026-07-08");
    expect(localDayKey(t, "Asia/Manila")).toBe("2026-07-09");
  });

  it("increments on consecutive days, once per day", () => {
    let s = applyCompletionDay(emptyStreak, "2026-07-08");
    expect(s.count).toBe(1);
    s = applyCompletionDay(s, "2026-07-08"); // second lesson same day
    expect(s.count).toBe(1);
    s = applyCompletionDay(s, "2026-07-09");
    expect(s.count).toBe(2);
  });

  it("resets after a missed day", () => {
    let s = applyCompletionDay(emptyStreak, "2026-07-01");
    s = applyCompletionDay(s, "2026-07-03");
    expect(s.count).toBe(1);
  });

  it("handles month boundaries", () => {
    let s = applyCompletionDay(emptyStreak, "2026-06-30");
    s = applyCompletionDay(s, "2026-07-01");
    expect(s.count).toBe(2);
  });

  it("shows 0 once the streak is dead but keeps alive through yesterday", () => {
    const s = applyCompletionDay(emptyStreak, "2026-07-08");
    expect(isStreakAlive(s, "2026-07-09")).toBe(true);
    expect(displayStreak(s, "2026-07-10")).toBe(0);
  });

  it("validates IANA timezones", () => {
    expect(isValidTimeZone("Asia/Manila")).toBe(true);
    expect(isValidTimeZone("UTC")).toBe(true);
    expect(isValidTimeZone("Mars/Phobos")).toBe(false);
    expect(isValidTimeZone("")).toBe(false);
  });

  it("falls back to UTC day keys for an invalid stored timezone instead of throwing", () => {
    const t = Date.UTC(2026, 6, 9, 3, 0, 0);
    expect(localDayKey(t, "Mars/Phobos")).toBe("2026-07-09");
  });
});

/** The pre-round-2 implementation, verbatim: a fresh formatter per call. */
function oracleLocalDayKey(timestampMs: number, timeZone: string): string {
  const format = (tz: string) =>
    new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(timestampMs));
  try {
    return format(timeZone);
  } catch {
    return format("UTC");
  }
}

describe("localDayKey formatter cache", () => {
  it("matches the uncached implementation across zones and 1970-2100", () => {
    let seed = 7;
    const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    const zones = [
      "UTC", "Asia/Manila", "America/Los_Angeles", "Pacific/Kiritimati", "America/St_Johns",
      "Asia/Kathmandu", "Australia/Lord_Howe", "Europe/London", "Not/AZone", "",
    ];
    const lo = Date.UTC(1970, 0, 1);
    const hi = Date.UTC(2100, 0, 1);
    let mismatches = 0;
    for (let i = 0; i < 10_000; i++) {
      // half uniform over the range, half pinned within a minute of a UTC hour
      // boundary, where zone offsets flip the calendar day
      const t = i % 2 === 0
        ? Math.floor(lo + rnd() * (hi - lo))
        : Math.floor(lo + rnd() * (hi - lo) / 3_600_000) * 3_600_000 + Math.floor((rnd() - 0.5) * 120_000);
      const tz = zones[i % zones.length]!;
      if (localDayKey(t, tz) !== oracleLocalDayKey(t, tz)) mismatches++;
    }
    expect(mismatches).toBe(0);
  }, 120_000);

  it("keeps returning UTC keys for an invalid zone on every call (cached fallback)", () => {
    const t = Date.UTC(2026, 6, 9, 23, 30); // July 10 in Manila, July 9 in UTC
    for (let i = 0; i < 5; i++) {
      expect(localDayKey(t, "Mars/Phobos")).toBe("2026-07-09");
      expect(localDayKey(t, "")).toBe("2026-07-09");
    }
    // a valid zone looked up after the invalid ones is not polluted by them
    expect(localDayKey(t, "Asia/Manila")).toBe("2026-07-10");
  });

  it("stays correct when more zones are used than the cache holds", () => {
    const zones = Intl.supportedValuesOf?.("timeZone") ?? ["UTC", "Asia/Manila"];
    const t = Date.UTC(2026, 0, 1, 12);
    for (const tz of zones.slice(0, 200)) expect(localDayKey(t, tz)).toBe(oracleLocalDayKey(t, tz));
    expect(localDayKey(t, zones[0]!)).toBe(oracleLocalDayKey(t, zones[0]!));
  });

  it("still throws on an invalid timestamp, like the uncached version", () => {
    expect(() => oracleLocalDayKey(Number.NaN, "UTC")).toThrow(RangeError);
    expect(() => localDayKey(Number.NaN, "UTC")).toThrow(RangeError);
    expect(() => localDayKey(Number.NaN, "Not/AZone")).toThrow(RangeError);
  });
});
