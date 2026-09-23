import { describe, expect, it, vi } from "vitest";
import { CONTENT_FILE_NAME, CourseContentLoader, type CourseBundle, type WebCourseBootstrap } from "@aral/core";
import { CONTENT_RETRY_AFTER_MS, createContentUpdater, type ContentUpdaterDeps } from "./content-update";

const bundle = (version: number, id = "en-tl"): CourseBundle => ({
  id, version, baseLang: "en", targetLang: "tl", title: "Test course",
  units: [
    { id: "u1", title: "Greetings", tier: "a", lessons: [{ id: "l1", title: "Hello", xp: 10,
      exercises: [{ id: "l1-ex1", type: "choice", prompt: "Choose", answer: "Kumusta", distractors: ["Paalam"] }] }] },
    { id: "u2", title: "Next", tier: "a", lessons: [{ id: "l2", title: "Next lesson", xp: 20,
      exercises: [{ id: "l2-ex1", type: "match_pairs", pairs: [{ left: "a", right: "b" }] }] }] },
  ],
  vocab: {}, audio: {}, audioTexts: {},
});

function setup(overrides: Partial<ContentUpdaterDeps> = {}) {
  let failedAt: number | null = null;
  const deps: ContentUpdaterDeps = {
    current: { id: "en-tl", version: 8 },
    fetchManifest: vi.fn(async () => ({ version: 9, bundle: "course_en_tl_v9.json" })),
    fetchBundle: vi.fn(async () => bundle(9)),
    save: vi.fn(async () => {}),
    ready: Promise.resolve(),
    failedAt: { get: () => failedAt, set: (at) => { failedAt = at; } },
    now: () => 1_000_000,
    ...overrides,
  };
  return { deps, updater: createContentUpdater(deps), failedAt: () => failedAt };
}

describe("OFF-04 content update", () => {
  it("reports current when the server has nothing newer, without downloading", async () => {
    const { deps, updater } = setup({ fetchManifest: vi.fn(async () => ({ version: 8, bundle: "course_en_tl_v8.json" })) });
    await expect(updater.run()).resolves.toEqual({ status: "current", version: 8 });
    expect(deps.fetchBundle).not.toHaveBeenCalled();
  });

  it("is silent (offline) when the manifest cannot be fetched", async () => {
    const { deps, updater } = setup({ fetchManifest: vi.fn(async () => { throw new Error("Network request failed"); }) });
    await expect(updater.run()).resolves.toEqual({ status: "offline", version: null });
    expect(deps.save).not.toHaveBeenCalled();
  });

  it("stores a newer version split into sequentially named files the loader accepts", async () => {
    const { deps, updater, failedAt } = setup();
    await expect(updater.run()).resolves.toEqual({ status: "updated", version: 9 });
    expect(deps.save).toHaveBeenCalledTimes(1);
    const [version, bootstrap, files] = vi.mocked(deps.save).mock.calls[0]! as [number, WebCourseBootstrap, Map<string, string>];
    expect(version).toBe(9);
    expect(bootstrap).toMatchObject({ id: "en-tl", version: 9, unitCount: 2, lessonCount: 2 });
    for (const name of files.keys()) expect(name).toMatch(CONTENT_FILE_NAME);
    expect([...files.keys()][0]).toBe("unit-00000000000000000000.json");
    const loader = new CourseContentLoader(bootstrap, async (file) => JSON.parse(files.get(file)!));
    expect((await loader.loadLesson("l2"))?.id).toBe("l2");
    expect(failedAt()).toBeNull();
  });

  it("fails without storing anything when the bundle doesn't match the manifest or course", async () => {
    for (const wrong of [bundle(9, "en-es"), bundle(10), { nope: true }, null]) {
      const { deps, updater, failedAt } = setup({ fetchBundle: vi.fn(async () => wrong) });
      await expect(updater.run()).resolves.toEqual({ status: "failed", version: 9 });
      expect(deps.save).not.toHaveBeenCalled();
      expect(failedAt()).toBe(1_000_000);
    }
  });

  it("reports failed when the download or the write throws", async () => {
    const download = setup({ fetchBundle: vi.fn(async () => { throw new Error("The request timed out."); }) });
    await expect(download.updater.run()).resolves.toEqual({ status: "failed", version: 9 });
    const write = setup({ save: vi.fn(async () => { throw new Error("disk full"); }) });
    await expect(write.updater.run()).resolves.toEqual({ status: "failed", version: 9 });
  });

  it("downloads at most once per process", async () => {
    const { deps, updater } = setup();
    const first = updater.run();
    const second = updater.run();
    expect(second).toBe(first);
    await first;
    await updater.run();
    expect(deps.fetchManifest).toHaveBeenCalledTimes(1);
    expect(deps.fetchBundle).toHaveBeenCalledTimes(1);
  });

  it("waits out the retry delay after a failed download instead of re-spending data", async () => {
    let failedAt: number | null = 1_000_000 - 60_000;
    const failed = { get: () => failedAt, set: (at: number | null) => { failedAt = at; } };
    const recent = setup({ failedAt: failed });
    await expect(recent.updater.run()).resolves.toEqual({ status: "failed", version: 9 });
    expect(recent.deps.fetchBundle).not.toHaveBeenCalled();
    failedAt = 1_000_000 - CONTENT_RETRY_AFTER_MS;
    const later = setup({ failedAt: failed });
    await expect(later.updater.run()).resolves.toEqual({ status: "updated", version: 9 });
    expect(failedAt).toBeNull();
    // a clock that went backwards doesn't block updates forever
    failedAt = 1_000_000 + 60_000;
    await expect(setup({ failedAt: failed }).updater.run()).resolves.toEqual({ status: "updated", version: 9 });
  });

  it("does not write until launch-time pruning has finished", async () => {
    let release!: () => void;
    const ready = new Promise<void>((resolve) => { release = resolve; });
    const { deps, updater } = setup({ ready });
    const pending = updater.run();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(deps.fetchBundle).toHaveBeenCalled();
    expect(deps.save).not.toHaveBeenCalled();
    release();
    await pending;
    expect(deps.save).toHaveBeenCalledTimes(1);
  });

  it("notifies subscribers of each state", async () => {
    const { updater } = setup();
    const seen: string[] = [];
    const unsubscribe = updater.subscribe(() => seen.push(updater.get().status));
    expect(updater.get().status).toBe("idle");
    await updater.run();
    unsubscribe();
    expect(seen).toEqual(["checking", "updated"]);
  });
});
