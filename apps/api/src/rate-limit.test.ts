import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "./app";

// Its own instance: the limiter store is in-memory per app and keyed by IP
// and route, so sharing app.test.ts's instance would leak exhausted buckets.
let app: ReturnType<typeof buildApp>;
beforeAll(async () => {
  app = buildApp();
  await app.ready();
});
afterAll(async () => {
  await app.close();
});

describe("rate limiting", () => {
  it("a 429 carries Retry-After and the app's error contract; buckets are per route", async () => {
    let last = await app.inject({ method: "POST", url: "/auth/login", payload: {} });
    // invalid bodies count too — that is intended (they still cost a request)
    for (let i = 1; i < 11; i++) last = await app.inject({ method: "POST", url: "/auth/login", payload: {} });
    expect(last.statusCode).toBe(429);
    // WEB-12's client countdown reads this header; a plugin upgrade must not drop it
    const retryAfter = last.headers["retry-after"] as string;
    expect(retryAfter).toMatch(/^\d+$/);
    expect(Number(retryAfter)).toBeGreaterThanOrEqual(1);
    expect(Number(retryAfter)).toBeLessThanOrEqual(60);
    expect(last.headers["x-ratelimit-limit"]).toBe("10");
    expect(last.json()).toEqual({ error: expect.stringMatching(/Rate limit exceeded/) });
    expect(last.headers["cache-control"]).toBe("no-store");
    expect(last.headers["x-content-type-options"]).toBe("nosniff");

    const sync = await app.inject({ method: "POST", url: "/sync", payload: { events: [] } });
    expect(sync.statusCode).toBe(401);
    expect(sync.headers["x-ratelimit-limit"]).toBe("300");
  });
});
