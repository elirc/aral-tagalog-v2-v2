import { describe, expect, it, vi } from "vitest";
import { connectionForbidsPrefetch, schedulePrefetch, type PrefetchDeps } from "./prefetch";

function fakeDeps(over: Partial<PrefetchDeps> = {}) {
  const queue = new Map<number, () => void>();
  let next = 1;
  const deps: PrefetchDeps = {
    load: vi.fn().mockResolvedValue({}),
    idle: (cb) => { const h = next++; queue.set(h, cb); return h; },
    cancelIdle: (h) => { queue.delete(h); },
    connection: null,
    attempted: new Set(),
    ...over,
  };
  const flush = () => { for (const [h, cb] of [...queue]) { queue.delete(h); cb(); } };
  return { deps, flush };
}

describe("schedulePrefetch", () => {
  it("loads once, during idle", () => {
    const { deps, flush } = fakeDeps();
    schedulePrefetch("l1", deps);
    expect(deps.load).not.toHaveBeenCalled();
    flush();
    expect(deps.load).toHaveBeenCalledTimes(1);
    expect(deps.load).toHaveBeenCalledWith("l1");
  });

  it("one attempt per id, even when re-scheduled by a re-render", () => {
    const { deps, flush } = fakeDeps();
    schedulePrefetch("l1", deps);
    schedulePrefetch("l1", deps);
    flush();
    schedulePrefetch("l1", deps);
    flush();
    expect(deps.load).toHaveBeenCalledTimes(1);
  });

  it("skips on save-data and slow connections; unknown connections proceed", () => {
    for (const connection of [{ saveData: true }, { effectiveType: "2g" }, { effectiveType: "slow-2g" }]) {
      const { deps, flush } = fakeDeps({ connection });
      schedulePrefetch("l1", deps);
      flush();
      expect(deps.load).not.toHaveBeenCalled();
    }
    expect(connectionForbidsPrefetch(undefined)).toBe(false);
    expect(connectionForbidsPrefetch({ effectiveType: "4g" })).toBe(false);
  });

  it("a failure is swallowed and not retried", async () => {
    const load = vi.fn().mockRejectedValue(new Error("offline"));
    const { deps, flush } = fakeDeps({ load });
    schedulePrefetch("l1", deps);
    flush();
    await Promise.resolve();
    schedulePrefetch("l1", deps);
    flush();
    expect(load).toHaveBeenCalledTimes(1);
    const throwing = fakeDeps({ load: () => { throw new Error("sync"); } });
    schedulePrefetch("l2", throwing.deps);
    expect(() => throwing.flush()).not.toThrow();
  });

  it("cancel before idle means no request (unmount, or a session started)", () => {
    const { deps, flush } = fakeDeps();
    const cancel = schedulePrefetch("l1", deps);
    cancel();
    flush();
    expect(deps.load).not.toHaveBeenCalled();
    expect(deps.attempted.has("l1")).toBe(false);
  });

  it("does nothing without a target", () => {
    const { deps, flush } = fakeDeps();
    schedulePrefetch(null, deps);
    flush();
    expect(deps.load).not.toHaveBeenCalled();
  });
});
