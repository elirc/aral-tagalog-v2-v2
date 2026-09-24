import { describe, expect, it } from "vitest";
import { reduceEvents, type ProgressEvent } from "./events";
import fixture from "./fixtures/events-golden.json";
import golden from "./fixtures/events-golden.expected.json";

/**
 * Golden fold snapshot. The fixture is ~410 seeded-random events covering all
 * five event types, duplicate ids (some re-sent with a different payload),
 * equal and out-of-order timestamps, future timestamps, replays, the `review`
 * pseudo-lesson, ids both missed and mastered in one event, junk goals and
 * tiers, spanning more than DAY_STATS_KEPT days. The expected output was
 * produced by the reducer *before* the round-2 performance work and is
 * committed, so any optimisation that changes a single byte of derived state
 * — including the baseline-overlay path and the invalid-zone UTC fallback —
 * fails here. Regenerate only for a deliberate, documented semantic change.
 */
const events = fixture.events as unknown as ProgressEvent[];
const expected = golden as Record<string, { full: unknown; overlay: unknown }>;
const half = Math.floor(events.length / 2);

describe("reduceEvents golden snapshot", () => {
  for (const tz of ["Asia/Manila", "America/Los_Angeles", "Not/AZone"]) {
    it(`full fold is byte-identical in ${tz}`, () => {
      expect(JSON.stringify(reduceEvents(events, tz, fixture.now))).toBe(JSON.stringify(expected[tz]!.full));
    });

    it(`baseline + overlay fold is byte-identical in ${tz}`, () => {
      const baseline = reduceEvents(events.slice(0, half), tz, fixture.now);
      const overlay = reduceEvents(events.slice(half), tz, fixture.now, baseline);
      expect(JSON.stringify(overlay)).toBe(JSON.stringify(expected[tz]!.overlay));
    });
  }

  it("input order does not matter", () => {
    const reversed = [...events].reverse();
    expect(JSON.stringify(reduceEvents(reversed, "Asia/Manila", fixture.now)))
      .toBe(JSON.stringify(expected["Asia/Manila"]!.full));
  });
});
