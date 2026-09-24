import { createHash } from "node:crypto";
import { createReadStream, existsSync, readFileSync, statSync, type Stats } from "node:fs";
import { open } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";
import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { notModified } from "../conditional";
import { env } from "../env";

/**
 * Content is served straight from the compiled bundle files (packages/content/dist).
 * Bundles are immutable and versioned (CNT-03), so there's no content in the DB —
 * one less thing to keep in sync.
 *
 * The manifest and the unversioned bundle name change content under a fixed
 * URL, so they are served `max-age=0, must-revalidate` with a content-derived
 * strong ETag (sha256 of the bytes — stable across a docker image and a dev
 * checkout, unlike mtime) plus Last-Modified, and answer a matching
 * conditional GET/HEAD with a bodiless 304. Versioned bundle names are
 * `immutable` and need no validator.
 *
 * Cached validators are keyed on `size:mtimeMs` from a per-request stat
 * (~0.1 ms), so `pnpm content:build` under a running `api:dev` is picked up.
 * A same-size rewrite within the same millisecond would not be noticed;
 * content builds change size, so that is accepted.
 */

const REVALIDATE = "public, max-age=0, must-revalidate";

interface Validators {
  key: string;
  etag: string;
  lastModified: string;
  mtimeMs: number;
}

const statKey = (st: Stats) => `${st.size}:${st.mtimeMs}`;
const tagOf = (hex: string) => `"${hex}"`;

function statOrNull(path: string): Stats | null {
  try {
    const st = statSync(path);
    return st.isFile() ? st : null;
  } catch {
    return null;
  }
}

/** The manifest is small (~1 MB): keep its bytes, not just its validators. */
const manifests = new Map<string, Validators & { body: Buffer }>();
function manifestEntry(path: string) {
  // stat *before* reading: if the file is rewritten in between, the cached
  // body is newer than its key and the next request re-reads — never the
  // reverse (an old body pinned under a new key)
  const st = statOrNull(path);
  if (!st) return null;
  const key = statKey(st);
  const hit = manifests.get(path);
  if (hit?.key === key) return hit;
  const body = readFileSync(path);
  const entry = {
    key,
    body,
    etag: tagOf(createHash("sha256").update(body).digest("hex")),
    lastModified: new Date(st.mtimeMs).toUTCString(),
    mtimeMs: st.mtimeMs,
  };
  manifests.set(path, entry);
  return entry;
}

/**
 * The unversioned bundle is ~27 MB: never buffer it. Hash it once per file
 * version with a streaming digest; concurrent first requests share the
 * promise. A failed hash is not cached, and neither is one whose file changed
 * while it was being read (re-stat afterwards): pairing a new file's hash
 * with an old version's key could later 304 a client holding stale bytes.
 */
const bundleValidators = new Map<string, { key: string; promise: Promise<Validators> }>();
function bundleEntry(path: string, st: Stats): Promise<Validators> {
  const key = statKey(st);
  const hit = bundleValidators.get(path);
  if (hit?.key === key) return hit.promise;
  const promise = new Promise<Validators>((resolve, reject) => {
    const hash = createHash("sha256");
    createReadStream(path)
      .on("data", (chunk) => hash.update(chunk))
      .on("error", reject)
      .on("end", () => {
        const after = statOrNull(path);
        if (!after || statKey(after) !== key) return reject(new Error("bundle changed while hashing"));
        resolve({
          key,
          etag: tagOf(hash.digest("hex")),
          lastModified: new Date(st.mtimeMs).toUTCString(),
          mtimeMs: st.mtimeMs,
        });
      });
  });
  bundleValidators.set(path, { key, promise });
  promise.catch(() => {
    if (bundleValidators.get(path)?.promise === promise) bundleValidators.delete(path);
  });
  return promise;
}

/**
 * An empty body for HEAD responses. Fastify's auto-HEAD handler overwrites
 * content-length with 0 when the payload is undefined, and would drain a
 * real file stream from disk just to discard it; an empty stream keeps the
 * header we set and reads nothing.
 */
const noBody = () => Readable.from([]);

/** Set the caching headers; true when a 304 was sent. */
function revalidate(req: FastifyRequest, reply: FastifyReply, v: Validators): boolean {
  reply.header("cache-control", REVALIDATE);
  reply.header("etag", v.etag);
  reply.header("last-modified", v.lastModified);
  if (notModified(req.headers, v.etag, v.mtimeMs)) {
    // no content-length on a 304 (it would describe the 304, not the
    // representation, and some caches would store it)
    reply.code(304).send(req.method === "HEAD" ? noBody() : undefined);
    return true;
  }
  return false;
}

export function contentRoutes(app: FastifyInstance, contentDir: string = env.contentDir) {
  app.get<{ Params: { courseId: string } }>("/content/courses/:courseId/manifest", async (req, reply) => {
    if (req.params.courseId !== "en-tl") return reply.code(404).send({ error: "unknown course" });
    const entry = manifestEntry(join(contentDir, "manifest.json"));
    if (!entry) return reply.code(503).send({ error: "content not built" });
    if (revalidate(req, reply, entry)) return reply;
    return reply.type("application/json").send(entry.body);
  });

  app.get<{ Params: { name: string } }>("/content/bundles/:name", async (req, reply) => {
    // strict allowlist pattern — no path traversal
    if (!/^course_[a-z]+_[a-z]+(_v\d+)?\.json$/.test(req.params.name))
      return reply.code(400).send({ error: "bad bundle name" });
    const path = join(contentDir, req.params.name);
    // open first and stat the handle, so content-length describes exactly the
    // bytes this stream will read even if a build replaces the file meanwhile
    const file = await open(path, "r").catch(() => null);
    const st = file ? await file.stat().catch(() => null) : null;
    if (!file || !st?.isFile()) {
      await file?.close();
      return reply.code(404).send({ error: "no such bundle" });
    }
    if (/_v\d+\.json$/.test(req.params.name)) {
      reply.header("cache-control", "public, max-age=31536000, immutable");
    } else {
      // no validator (plain 200) if the file changed under the hash: an
      // extra download, never a stale 304
      const validators = await bundleEntry(path, st).catch(() => null);
      if (validators === null) reply.header("cache-control", REVALIDATE);
      else if (revalidate(req, reply, validators)) {
        await file.close();
        return reply;
      }
    }
    reply.header("content-length", st.size);
    reply.type("application/json");
    if (req.method === "HEAD") {
      await file.close();
      return reply.send(noBody());
    }
    // autoClose (the default) releases the handle on end, error or abort
    return reply.send(file.createReadStream());
  });

  app.get<{ Params: { file: string } }>("/content/audio/:file", async (req, reply) => {
    if (!/^[a-z0-9_]+\.(mp3|wav|m4a|ogg)$/.test(req.params.file))
      return reply.code(400).send({ error: "bad audio name" });
    const path = join(env.audioDir, req.params.file);
    if (!existsSync(path)) return reply.code(404).send({ error: "no such clip" });
    reply.header("cache-control", "public, max-age=31536000, immutable");
    const types: Record<string, string> = {
      mp3: "audio/mpeg",
      wav: "audio/wav",
      m4a: "audio/mp4",
      ogg: "audio/ogg",
    };
    const ext = req.params.file.split(".").pop()!;
    return reply.type(types[ext] ?? "application/octet-stream").send(createReadStream(path));
  });
}
