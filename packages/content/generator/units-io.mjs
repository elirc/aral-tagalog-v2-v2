/**
 * Fast, shared access to unit files (E3).
 *
 * `yaml` needs 90–240 ms to parse one 9 KB generated unit on the authoring
 * machine, so a pass over ~3,000 files cost ten minutes, and the generator,
 * the review and the compiler each paid it (the generator twice). Two remedies,
 * both dependency-free:
 *
 * - `scanUnitText` reads the handful of fields the generator needs (unit id,
 *   Tagalog prompt/answer lines) with a line scan — no YAML parse at all.
 * - `readUnits` parses what it must across worker threads and keeps a
 *   content-addressed cache (`.cache/units-v1.json`, keyed by the SHA-1 of the
 *   file text), so a file that has not changed is never parsed twice.
 *   The cache can only ever return the parse of byte-identical text.
 */

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Worker } from "node:worker_threads";
import { parse } from "yaml";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const cacheFile = join(root, ".cache", "units-v1.json");

// ------------------------------------------------------------- line scanning

/** a YAML scalar as written on one line, with its quoting removed */
export function unquoteScalar(raw) {
  const value = raw.trim();
  if (value.startsWith("'") && value.endsWith("'") && value.length >= 2)
    return value.slice(1, -1).replace(/''/g, "'");
  if (value.startsWith('"') && value.endsWith('"') && value.length >= 2)
    return JSON.parse(value);
  return value;
}

const TL_FIELD = /^\s*(?:-\s+)?(prompt_tl|answer_tl):\s+(.+)$/;

/**
 * Unit id and every Tagalog prompt/answer sentence, without a YAML parse.
 * Generated units write each of these as a single-line scalar (the generator
 * stringifies with `lineWidth: 0`), which is what makes a line scan exact.
 */
export function scanUnitText(text) {
  const id = /^id:\s+(.+)$/m.exec(text)?.[1];
  const sentences = [];
  for (const line of text.split(/\r?\n/)) {
    const m = TL_FIELD.exec(line);
    if (m) sentences.push(unquoteScalar(m[2]));
  }
  return { id: id ? unquoteScalar(id) : null, sentences };
}

// ------------------------------------------------------------------ parsing

export function hashText(text) {
  return createHash("sha1").update(text).digest("hex");
}

let memo = null;
function loadCache() {
  if (memo) return memo;
  memo = new Map();
  if (process.env.ARAL_NO_UNIT_CACHE) return memo;
  try {
    if (existsSync(cacheFile)) for (const [k, v] of Object.entries(JSON.parse(readFileSync(cacheFile, "utf8")))) memo.set(k, v);
  } catch {
    memo = new Map(); // a corrupt cache is only a slower run
  }
  return memo;
}

function saveCache(keep) {
  if (process.env.ARAL_NO_UNIT_CACHE) return;
  const cache = loadCache();
  // keep only entries for files that exist now, so the cache never grows
  // without bound across authoring runs
  const out = {};
  for (const key of keep) if (cache.has(key)) out[key] = cache.get(key);
  mkdirSync(dirname(cacheFile), { recursive: true });
  writeFileSync(cacheFile, JSON.stringify(out));
}

const WORKER_SOURCE = `
const { parentPort } = require("node:worker_threads");
const { parse } = require(${JSON.stringify(join(root, "node_modules", "yaml"))});
parentPort.on("message", (jobs) => {
  const out = [];
  for (const { key, text } of jobs) {
    try { out.push({ key, value: parse(text) }); }
    catch (error) { out.push({ key, error: String(error && error.message || error) }); }
  }
  parentPort.postMessage(out);
});
`;

async function parseInWorkers(jobs) {
  const results = new Map();
  if (jobs.length === 0) return results;
  const threads = Math.max(1, Math.min(availableParallelism() - 1, 8, Math.ceil(jobs.length / 8)));
  if (threads === 1 || jobs.length < 16) {
    for (const { key, text } of jobs) results.set(key, { value: parse(text) });
    return results;
  }
  const chunks = Array.from({ length: threads }, () => []);
  jobs.forEach((job, i) => chunks[i % threads].push(job));
  await Promise.all(chunks.map((chunk) => new Promise((done, fail) => {
    const worker = new Worker(WORKER_SOURCE, { eval: true });
    worker.once("message", (out) => {
      for (const r of out) results.set(r.key, r);
      void worker.terminate();
      done();
    });
    worker.once("error", fail);
    worker.postMessage(chunk);
  })));
  return results;
}

/**
 * Parse many unit files. Returns `[{ file, text, unit }]` in input order.
 * Unchanged files come from the content-hash cache; the rest are parsed in
 * parallel. Throws with the file name on a YAML error.
 */
export async function readUnits(paths, { cache = true } = {}) {
  const texts = paths.map((path) => readFileSync(path, "utf8"));
  const keys = texts.map(hashText);
  const store = cache ? loadCache() : new Map();
  const jobs = [];
  const queued = new Set();
  keys.forEach((key, i) => {
    if (store.has(key) || queued.has(key)) return;
    queued.add(key);
    jobs.push({ key, text: texts[i] });
  });
  const parsed = await parseInWorkers(jobs);
  for (const [key, r] of parsed) {
    if (r.error) {
      const i = keys.indexOf(key);
      throw new Error(`${paths[i]}: ${r.error}`);
    }
    store.set(key, r.value);
  }
  if (cache) saveCache(new Set(keys));
  // hand every caller its own copy: the cache must never see a mutation
  return paths.map((path, i) => ({ file: path, text: texts[i], unit: structuredClone(store.get(keys[i])) }));
}
