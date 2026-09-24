import { describe, expect, it } from "vitest";
import { formatWait, MAX_RETRY_AFTER_SECONDS, parseRetryAfter, shouldSync } from "./retry-after";

const NOW = Date.UTC(2026, 9, 21, 7, 28, 0);

describe("parseRetryAfter", () => {
  it("reads delta-seconds", () => {
    expect(parseRetryAfter("30", NOW)).toBe(30);
    expect(parseRetryAfter(" 45 ", NOW)).toBe(45);
    expect(parseRetryAfter("1.2", NOW)).toBe(2); // rounds up: never retry early
  });

  it("reads an HTTP-date relative to now", () => {
    expect(parseRetryAfter(new Date(NOW + 90_000).toUTCString(), NOW)).toBe(90);
  });

  it("a date exactly now or in the past waits the 1 s floor", () => {
    expect(parseRetryAfter(new Date(NOW).toUTCString(), NOW)).toBe(1);
    expect(parseRetryAfter(new Date(NOW - 60_000).toUTCString(), NOW)).toBe(1);
    expect(parseRetryAfter("0", NOW)).toBe(1);
  });

  it("clamps absurd values to the ceiling", () => {
    expect(parseRetryAfter("1e9", NOW)).toBe(MAX_RETRY_AFTER_SECONDS);
    expect(parseRetryAfter("86400", NOW)).toBe(MAX_RETRY_AFTER_SECONDS);
    expect(parseRetryAfter(new Date(NOW + 86_400_000).toUTCString(), NOW)).toBe(MAX_RETRY_AFTER_SECONDS);
    expect(parseRetryAfter("1e999", NOW)).toBe(MAX_RETRY_AFTER_SECONDS);
  });

  it("absent, empty, negative and junk values are undefined", () => {
    for (const bad of [null, undefined, "", "   ", "-5", "abc", "Infinity", "NaN", "5 seconds", "Wed, 99 Foo 2026"]) {
      expect(parseRetryAfter(bad, NOW), String(bad)).toBeUndefined();
    }
  });
});

describe("formatWait", () => {
  it("uses seconds under a minute, words near one, minutes above", () => {
    expect(formatWait(45)).toBe("45 s");
    expect(formatWait(1)).toBe("1 s");
    expect(formatWait(60)).toBe("about a minute");
    expect(formatWait(120)).toBe("2 min");
    expect(formatWait(300)).toBe("5 min");
  });
});

describe("shouldSync", () => {
  it("waits until the retry time", () => {
    expect(shouldSync(NOW, null)).toBe(true);
    expect(shouldSync(NOW, NOW + 1)).toBe(false);
    expect(shouldSync(NOW, NOW)).toBe(true);
  });
});
