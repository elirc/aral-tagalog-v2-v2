import { describe, expect, it, vi } from "vitest";
import type { ProgressEvent } from "@aral/core";
import { createWriteQueue } from "./write-queue";

const event = (id: string): ProgressEvent => ({ id, type: "hearts_lost", occurredAt: 1, count: 1 });

describe("outbox write queue (M-03)", () => {
  it("writes straight through when storage works", () => {
    const written: string[] = [];
    const queue = createWriteQueue((events) => { written.push(...events.map((e) => e.id)); });
    expect(queue.add([event("a"), event("b")])).toBe(true);
    expect(written).toEqual(["a", "b"]);
    expect(queue.pending).toEqual([]);
  });

  it("never throws; keeps a failed batch and reports the error", () => {
    const onError = vi.fn();
    const queue = createWriteQueue(() => { throw new Error("disk full"); }, onError);
    expect(() => queue.add([event("a")])).not.toThrow();
    expect(queue.add([event("a")])).toBe(false);
    expect(queue.pending.map((e) => e.id)).toEqual(["a"]);
    expect(onError).toHaveBeenCalledWith(expect.objectContaining({ message: "disk full" }));
  });

  it("retries in order, without duplicates, and lands each event once", () => {
    const stored = new Map<string, ProgressEvent>();
    let broken = true;
    const write = vi.fn((events: ProgressEvent[]) => {
      if (broken) throw new Error("locked");
      for (const e of events) if (!stored.has(e.id)) stored.set(e.id, e); // INSERT OR IGNORE
    });
    const queue = createWriteQueue(write);
    queue.add([event("completion")]);
    queue.add([event("heart"), event("completion")]);
    expect(queue.pending.map((e) => e.id)).toEqual(["completion", "heart"]);
    broken = false;
    expect(queue.flush()).toBe(true);
    expect(write).toHaveBeenLastCalledWith([event("completion"), event("heart")]);
    expect([...stored.keys()]).toEqual(["completion", "heart"]);
    expect(queue.pending).toEqual([]);
    expect(queue.flush()).toBe(true);
    expect(write).toHaveBeenCalledTimes(3);
  });

  it("a later add retries the earlier failed events first", () => {
    const order: string[] = [];
    let fail = 1;
    const queue = createWriteQueue((events) => {
      if (fail-- > 0) throw new Error("busy");
      order.push(...events.map((e) => e.id));
    });
    expect(queue.add([event("first")])).toBe(false);
    expect(queue.add([event("second")])).toBe(true);
    expect(order).toEqual(["first", "second"]);
  });
});
