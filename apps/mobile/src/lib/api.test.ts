import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "./api";

vi.mock("expo-constants", () => ({ default: { expoConfig: { extra: { apiUrl: "https://api.example.com" } } } }));

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("mobile API requests", () => {
  it("aborts an unresponsive API and releases the caller", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn((_url: string, options: RequestInit) => new Promise((_, reject) => {
      options.signal?.addEventListener("abort", () => reject(new Error("aborted")));
    })));
    const request = api.login("person@example.com", "password");
    const assertion = expect(request).rejects.toThrow("timed out");
    await vi.advanceTimersByTimeAsync(15_000);
    await assertion;
    expect(vi.getTimerCount()).toBe(0);
  });

  it("gives the course bundle download 180 s instead of 15 s (M-02)", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn((_url: string, options: RequestInit) => new Promise((_, reject) => {
      options.signal?.addEventListener("abort", () => reject(new Error("aborted")));
    })));
    let settled = false;
    const request = api.bundle("course_en_tl.json");
    void request.catch(() => {}).finally(() => { settled = true; });
    await vi.advanceTimersByTimeAsync(15_000);
    expect(settled).toBe(false);
    const assertion = expect(request).rejects.toThrow("timed out");
    await vi.advanceTimersByTimeAsync(165_000);
    await assertion;
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each(["../secrets.json", "a/b.json", "bundle.txt", "", "x.json?y=1"])("refuses bundle name %j before any request", async (name) => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    await expect(api.bundle(name)).rejects.toThrow("Invalid bundle name");
    expect(fetch).not.toHaveBeenCalled();
  });

  it("requests a valid bundle name under /content/bundles", async () => {
    const fetch = vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ id: "en-tl" }) }));
    vi.stubGlobal("fetch", fetch);
    await expect(api.bundle("course_en_tl-v9.json")).resolves.toEqual({ id: "en-tl" });
    expect(fetch).toHaveBeenCalledWith("https://api.example.com/content/bundles/course_en_tl-v9.json", expect.anything());
  });

  it("handles logout's empty 204 response", async () => {
    const response = { ok: true, status: 204, json: vi.fn() };
    vi.stubGlobal("fetch", vi.fn(async () => response));
    await expect(api.logout("refresh-token")).resolves.toBeUndefined();
    expect(response.json).not.toHaveBeenCalled();
  });

  it("preserves API status codes needed for refresh and relogin", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: false, status: 401, json: async () => ({ error: "Expired" }) })));
    await expect(api.refresh("revoked-token")).rejects.toMatchObject({ status: 401, message: "Expired" });
  });
});
