import { mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../app";

// A private content dir, so these tests depend neither on a built course nor
// on the catalog module (which reads env.contentDir at import).
const dir = mkdtempSync(join(tmpdir(), "aral-content-"));
const manifestPath = join(dir, "manifest.json");
const manifest = { courseId: "en-tl", version: 1, bundle: "course_en_tl_v1.json", audio: { a: "audio/a.mp3" } };
const bundleBody = JSON.stringify({ id: "en-tl", version: 1, units: [{ id: "u1", lessons: [] }], pad: "x".repeat(70_000) });
writeFileSync(manifestPath, JSON.stringify(manifest));
writeFileSync(join(dir, "course_en_tl.json"), bundleBody);
writeFileSync(join(dir, "course_en_tl_v1.json"), bundleBody);

let app: ReturnType<typeof buildApp>;
beforeAll(async () => {
  app = buildApp({ contentDir: dir });
  await app.ready();
});
afterAll(async () => {
  await app.close();
  rmSync(dir, { recursive: true, force: true });
});

const MANIFEST = "/content/courses/en-tl/manifest";
const BUNDLE = "/content/bundles/course_en_tl.json";
const get = (url: string, headers: Record<string, string> = {}, method: "GET" | "HEAD" = "GET") =>
  app.inject({ method, url, headers });

describe("manifest validators", () => {
  it("serves the manifest with a strong etag, last-modified and revalidation", async () => {
    const res = await get(MANIFEST);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual(manifest);
    expect(res.headers.etag).toMatch(/^"[0-9a-f]{64}"$/);
    expect(res.headers["last-modified"]).toBe(new Date(statSync(manifestPath).mtimeMs).toUTCString());
    expect(res.headers["cache-control"]).toBe("public, max-age=0, must-revalidate");
    expect(res.headers["content-length"]).toBe(String(Buffer.byteLength(JSON.stringify(manifest))));
    expect(res.headers["content-type"]).toMatch(/^application\/json/);
  });

  it("answers a matching If-None-Match with a bodiless 304 carrying the same validators", async () => {
    const first = await get(MANIFEST);
    for (const tag of [first.headers.etag as string, `W/${first.headers.etag}`, `"stale", ${first.headers.etag}`]) {
      const res = await get(MANIFEST, { "if-none-match": tag });
      expect(res.statusCode).toBe(304);
      expect(res.payload.length).toBe(0);
      expect(res.headers.etag).toBe(first.headers.etag);
      expect(res.headers["cache-control"]).toBe("public, max-age=0, must-revalidate");
      expect(res.headers["content-length"]).toBeUndefined();
    }
  });

  it("sends the full body for a stale tag", async () => {
    const res = await get(MANIFEST, { "if-none-match": '"stale"' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual(manifest);
  });

  it("honours If-Modified-Since when no If-None-Match is sent", async () => {
    const mtime = statSync(manifestPath).mtimeMs;
    expect((await get(MANIFEST, { "if-modified-since": new Date(mtime + 5_000).toUTCString() })).statusCode).toBe(304);
    expect((await get(MANIFEST, { "if-modified-since": new Date(mtime - 5_000).toUTCString() })).statusCode).toBe(200);
  });

  it("HEAD gets the same validators, and a 304 without a bogus content-length", async () => {
    const full = await get(MANIFEST, {}, "HEAD");
    expect(full.statusCode).toBe(200);
    expect(full.payload).toBe("");
    expect(full.headers["content-length"]).toBe(String(Buffer.byteLength(JSON.stringify(manifest))));
    const cached = await get(MANIFEST, { "if-none-match": full.headers.etag as string }, "HEAD");
    expect(cached.statusCode).toBe(304);
    expect(cached.headers["content-length"]).toBeUndefined();
  });

  it("notices a rebuilt manifest under a running server", async () => {
    const before = await get(MANIFEST);
    const rebuilt = { ...manifest, version: 2, bundle: "course_en_tl_v2.json" };
    writeFileSync(manifestPath, JSON.stringify(rebuilt));
    try {
      const after = await get(MANIFEST, { "if-none-match": before.headers.etag as string });
      expect(after.statusCode).toBe(200);
      expect(after.json()).toEqual(rebuilt);
      expect(after.headers.etag).not.toBe(before.headers.etag);
    } finally {
      writeFileSync(manifestPath, JSON.stringify(manifest));
    }
  });
});

describe("bundle validators", () => {
  it("the unversioned bundle has a length, a stable content etag and revalidation", async () => {
    const a = await get(BUNDLE);
    const b = await get(BUNDLE);
    expect(a.statusCode).toBe(200);
    expect(a.payload).toBe(bundleBody);
    expect(a.headers["content-length"]).toBe(String(Buffer.byteLength(bundleBody)));
    expect(a.headers["transfer-encoding"]).toBeUndefined();
    expect(a.headers.etag).toMatch(/^"[0-9a-f]{64}"$/);
    expect(b.headers.etag).toBe(a.headers.etag);
    expect(a.headers["cache-control"]).toBe("public, max-age=0, must-revalidate");
    expect(a.headers["last-modified"]).toBeDefined();

    const cached = await get(BUNDLE, { "if-none-match": a.headers.etag as string });
    expect(cached.statusCode).toBe(304);
    expect(cached.payload.length).toBe(0);
    expect(cached.headers["content-length"]).toBeUndefined();
  });

  it("HEAD reports the bundle's length without a body", async () => {
    const res = await get(BUNDLE, {}, "HEAD");
    expect(res.statusCode).toBe(200);
    expect(res.payload).toBe("");
    expect(res.headers["content-length"]).toBe(String(Buffer.byteLength(bundleBody)));
    expect(res.headers.etag).toMatch(/^"[0-9a-f]{64}"$/);
  });

  it("versioned bundles stay immutable and need no validator", async () => {
    const res = await get("/content/bundles/course_en_tl_v1.json");
    expect(res.statusCode).toBe(200);
    expect(res.headers["cache-control"]).toBe("public, max-age=31536000, immutable");
    expect(res.headers.etag).toBeUndefined();
    expect(res.headers["content-length"]).toBe(String(Buffer.byteLength(bundleBody)));
  });

  it("a missing bundle is still a 404, a missing manifest a 503", async () => {
    expect((await get("/content/bundles/course_en_xx.json")).statusCode).toBe(404);
    const empty = buildApp({ contentDir: join(dir, "nope") });
    try {
      expect((await empty.inject({ method: "GET", url: MANIFEST })).statusCode).toBe(503);
    } finally {
      await empty.close();
    }
  });
});

describe("private responses", () => {
  it("never carry a validator", async () => {
    const res = await get("/me");
    expect(res.statusCode).toBe(401);
    expect(res.headers.etag).toBeUndefined();
    expect(res.headers["last-modified"]).toBeUndefined();
    expect(res.headers["cache-control"]).toBe("no-store");
  });
});
