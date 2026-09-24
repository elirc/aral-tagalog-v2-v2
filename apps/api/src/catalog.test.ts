import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { parseCatalogLesson, readCatalog } from "./catalog";

const directories: string[] = [];
function fixture(lessons: unknown[] = [{ id: "hello", xp: 10, exerciseCount: 1 }]) {
  const directory = mkdtempSync(join(tmpdir(), "aral-catalog-"));
  directories.push(directory);
  writeFileSync(join(directory, "manifest.json"), JSON.stringify({ courseId: "en-tl", version: 1, bundle: "course_en_tl_v1.json" }));
  writeFileSync(join(directory, "sync_catalog.json"), JSON.stringify({ id: "en-tl", version: 1, lessons }));
  return directory;
}
afterEach(() => {
  for (const directory of directories.splice(0)) rmSync(directory, { recursive: true, force: true });
});

describe("release content catalog", () => {
  it("loads the compact catalog without opening a full course bundle", () => {
    // No full bundle exists: a serverless function needs only these two files.
    const catalog = readCatalog(fixture());
    expect(catalog.maxAuthoredXp).toBe(15);
    expect([...catalog.lessonById.keys()]).toEqual(["hello"]);
    expect(catalog.lessonById.get("hello")).toEqual({ id: "hello", xp: 10, exerciseCount: 1 });
  });

  it("keeps existing default XP semantics and computes the maximum across lessons", () => {
    const catalog = readCatalog(fixture([
      { id: "default", exerciseCount: 1 },
      { id: "zero", xp: 0, exerciseCount: 2 },
      { id: "advanced", xp: 95, exerciseCount: 12 },
    ]));
    expect(catalog.maxAuthoredXp).toBe(100);
    expect(catalog.lessonById.get("default")?.xp).toBe(0);
    expect(readCatalog(fixture([{ id: "zero", xp: 0, exerciseCount: 1 }])).maxAuthoredXp).toBe(15);
  });

  it("does not retain unrelated payload fields", () => {
    const catalog = readCatalog(fixture([{ id: "hello", xp: 10, exerciseCount: 1, exercises: [{ answer: "hello" }] }]));
    expect(catalog.lessonById.get("hello")).toEqual({ id: "hello", xp: 10, exerciseCount: 1 });
  });

  it("rejects missing artifacts and truncated JSON", () => {
    const directory = fixture();
    writeFileSync(join(directory, "sync_catalog.json"), "{");
    expect(() => readCatalog(directory)).toThrow();
    expect(() => readCatalog(join(directory, "missing"))).toThrow();
  });

  it("requires the compact artifact even when a legacy full bundle exists", () => {
    const directory = fixture();
    rmSync(join(directory, "sync_catalog.json"));
    writeFileSync(join(directory, "course_en_tl_v1.json"), JSON.stringify({
      id: "en-tl", version: 1, units: [{ lessons: [{ id: "hello", xp: 10, exercises: [{}] }] }],
    }));
    expect(() => readCatalog(directory)).toThrow();
  });

  it("rejects empty or mismatched catalogs", () => {
    expect(() => readCatalog(fixture([]))).toThrow();
    const directory = fixture();
    const path = join(directory, "sync_catalog.json");
    const compact = JSON.parse(readFileSync(path, "utf8"));
    writeFileSync(path, JSON.stringify({ ...compact, version: 2 }));
    expect(() => readCatalog(directory)).toThrow("versions differ");
    writeFileSync(path, JSON.stringify({ ...compact, id: "other-course" }));
    expect(() => readCatalog(directory)).toThrow();
  });

  it("rejects duplicate lesson ids", () => {
    const directory = fixture([
      { id: "duplicate", xp: 10, exerciseCount: 1 },
      { id: "duplicate", xp: 20, exerciseCount: 2 },
    ]);
    expect(() => readCatalog(directory)).toThrow("duplicate lesson ids");
  });

  it.each([
    { id: "", xp: 10, exerciseCount: 1 },
    { id: "lesson", xp: -1, exerciseCount: 1 },
    { id: "lesson", xp: "10", exerciseCount: 1 },
    { id: "lesson", xp: 10, exerciseCount: 0 },
    { id: "lesson", xp: 10, exerciseCount: -1 },
    { id: "lesson", xp: 10, exerciseCount: 1.5 },
    { id: "lesson", xp: 10 },
    { id: 1, xp: 10, exerciseCount: 1 },
    { xp: 10, exerciseCount: 1 },
    { id: "lesson", xp: null, exerciseCount: 1 },
    { id: "lesson", xp: 10, exerciseCount: "1" },
    { id: "lesson", xp: 10, exerciseCount: null },
    null,
    [],
    "lesson",
    7,
  ])("rejects invalid authored validation data: %j", (lesson) => {
    expect(() => readCatalog(fixture([lesson]))).toThrow();
  });

  it("does not accept a path or mismatched version in the manifest", () => {
    const directory = fixture();
    for (const bundle of ["../secret.json", "course_en_tl_v2.json"]) {
      writeFileSync(join(directory, "manifest.json"), JSON.stringify({ courseId: "en-tl", version: 1, bundle }));
      expect(() => readCatalog(directory)).toThrow();
    }
  });

  it("rejects a lessons field that is missing or not an array", () => {
    for (const lessons of [undefined, "nope", {}, null]) {
      const directory = fixture();
      writeFileSync(join(directory, "sync_catalog.json"), JSON.stringify({ id: "en-tl", version: 1, lessons }));
      expect(() => readCatalog(directory)).toThrow();
    }
  });
});

/**
 * The lesson entries used to be validated by this Zod schema, which cost ~1 s
 * of cold start over the real catalog. The hand validator must accept, reject
 * and output exactly what it did; this fuzz keeps the old schema as the oracle.
 */
describe("parseCatalogLesson matches the zod schema it replaced", () => {
  const oracle = z.object({
    id: z.string().min(1),
    xp: z.number().finite().nonnegative().default(0),
    exerciseCount: z.number().int().positive(),
  });
  const values: unknown[] = [
    undefined, null, true, 0, -0, 1, -1, 1.5, 30, 1e308, Infinity, -Infinity, NaN,
    "", "x", "10", [], {}, [1],
  ];

  it("agrees on 5,000 random entries", () => {
    let seed = 99;
    const rnd = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    const pick = () => values[Math.floor(rnd() * values.length)];
    let accepted = 0;
    for (let i = 0; i < 5_000; i++) {
      // bias toward mostly-valid entries so both branches get exercised
      const entry: Record<string, unknown> = {};
      if (rnd() < 0.9) entry.id = rnd() < 0.8 ? `lesson-${i}` : pick();
      if (rnd() < 0.8) entry.xp = rnd() < 0.6 ? Math.floor(rnd() * 40) : pick();
      if (rnd() < 0.9) entry.exerciseCount = rnd() < 0.7 ? 1 + Math.floor(rnd() * 12) : pick();
      if (rnd() < 0.2) entry.extra = pick();
      const raw: unknown = rnd() < 0.03 ? pick() : entry;
      const expected = oracle.safeParse(raw);
      let actual: unknown;
      try {
        actual = parseCatalogLesson(raw, i);
      } catch {
        actual = undefined;
      }
      expect(actual === undefined, JSON.stringify(raw)).toBe(!expected.success);
      if (expected.success) {
        accepted++;
        expect(actual).toStrictEqual(expected.data);
      }
    }
    expect(accepted).toBeGreaterThan(1_000);
  });
});
