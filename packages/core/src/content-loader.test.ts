import { describe, expect, it, vi } from "vitest";
import { exercisePartition } from "./content-index";
import { CourseContentLoader } from "./content-loader";
import type { WebCourseBootstrap, WebCourseIndex, WebUnitContent } from "./types";

function fixture() {
  const unitFile = "unit-00000000000000000001.json";
  const vocabFile = "vocab-00000000000000000001.json";
  const indexFile = "index-00000000000000000001.json";
  const reviewFiles = Array.from({ length: 64 }, (_, i) => `review-${i.toString(16).padStart(20, "0")}.json`);
  const content: WebUnitContent = {
    courseId: "en-tl", version: 1,
    unit: { id: "unit1", title: "Unit", lessons: [{ id: "lesson1", title: "Lesson", xp: 10,
      exercises: Array.from({ length: 12 }, (_, i) => ({ id: `exercise-${i}`, type: "choice", prompt: "Pick", answer: "yes", distractors: ["no"], audio: "hello" })),
    }] }, audio: { hello: "audio/hello.mp3" }, audioTexts: { hello: "Kumusta" },
  };
  const index: WebCourseIndex = { id: "en-tl", version: 1, title: "Course", baseLang: "en", targetLang: "tl",
    units: [{ id: "unit1", title: "Unit", file: unitFile, lessons: [{ id: "lesson1", title: "Lesson", xp: 10 }] }],
    vocabFile, reviewFiles,
  };
  const bootstrap: WebCourseBootstrap = { id: "en-tl", version: 1, title: "Course", baseLang: "en", targetLang: "tl",
    indexFile, vocabFile, reviewFiles, unitCount: 1, lessonCount: 1 };
  const files = new Map<string, unknown>([
    [indexFile, index],
    [unitFile, content],
    [vocabFile, { courseId: "en-tl", version: 1, vocab: { hello: { id: "hello", lemma: "Kumusta", translation: "Hello" } }, audio: {} }],
  ]);
  reviewFiles.forEach((file, partition) => files.set(file, { courseId: "en-tl", version: 1,
    unitsByExercise: Object.fromEntries(content.unit.lessons[0]!.exercises.filter((ex) => exercisePartition(ex.id) === partition).map((ex) => [ex.id, 0])),
  }));
  const readJson = vi.fn(async (file: string) => {
    const data = files.get(file);
    if (!data) throw new Error("Missing file");
    return JSON.parse(JSON.stringify(data)) as unknown;
  });
  return { index, bootstrap, content, files, readJson, loader: new CourseContentLoader(bootstrap, readJson) };
}
const kind = (file: string) => file.split("-")[0];

describe("split course content loader", () => {
  it("knows nothing until the index is read, then answers metadata synchronously", async () => {
    const { loader, readJson } = fixture();
    expect(loader.index).toBeNull();
    expect(loader.findLesson("lesson1")).toBeNull();
    expect(await loader.loadReview([])).toBeNull();
    expect(readJson).not.toHaveBeenCalled();
    const [a, b] = await Promise.all([loader.loadIndex(), loader.loadIndex()]);
    expect(b).toBe(a);
    expect(readJson).toHaveBeenCalledTimes(1);
    expect(readJson.mock.calls[0]![0]).toBe("index-00000000000000000001.json");
    expect(loader.findLesson("lesson1")).toMatchObject({ unitTitle: "Unit", unitId: "unit1", unitIndex: 0 });
    expect(loader.unitsNow().map((unit) => unit.id)).toEqual(["unit1"]);
    expect(await loader.loadLesson("missing")).toBeNull();
    expect(readJson).toHaveBeenCalledTimes(1);
  });

  it("retries a failed index read and rejects an index that disagrees with the bootstrap", async () => {
    const { loader, readJson, index, bootstrap } = fixture();
    readJson.mockRejectedValueOnce(new Error("Offline"));
    await expect(loader.loadIndex()).rejects.toThrow("Offline");
    expect(loader.index).toBeNull();
    index.version = 2;
    await expect(loader.loadIndex()).rejects.toThrow("version");
    index.version = 1;
    bootstrap.unitCount = 5;
    await expect(loader.loadIndex()).rejects.toThrow("Invalid course index");
    bootstrap.unitCount = 1;
    expect((await loader.loadIndex()).units.length).toBe(1);
  });

  it("reads the index automatically on the first lesson request", async () => {
    const { loader, readJson, content } = fixture();
    expect(await loader.loadLesson("lesson1")).toEqual(content.unit.lessons[0]);
    expect(readJson.mock.calls.map(([file]) => kind(file))).toEqual(["index", "unit"]);
  });

  it("coalesces concurrent unit requests and remembers the lesson's audio", async () => {
    const { loader, readJson, content } = fixture();
    await loader.loadIndex();
    const [a, b] = await Promise.all([loader.loadLesson("lesson1"), loader.loadLesson("lesson1")]);
    expect(a).toEqual(content.unit.lessons[0]); expect(b).toBe(a);
    expect(readJson).toHaveBeenCalledTimes(2);
    expect(loader.audioFor("hello")).toEqual({ file: "audio/hello.mp3", text: "Kumusta" });
  });

  it("never caches a failed read", async () => {
    const { loader, readJson } = fixture();
    await loader.loadIndex();
    readJson.mockRejectedValueOnce(new Error("Offline"));
    await expect(loader.loadLesson("lesson1")).rejects.toThrow("Offline");
    expect(await loader.loadLesson("lesson1")).not.toBeNull();
    expect(readJson).toHaveBeenCalledTimes(3);
  });

  it("refuses mismatched versions and malformed units, and recovers on retry", async () => {
    const { loader, content, readJson } = fixture();
    await loader.loadIndex();
    content.version = 99;
    await expect(loader.loadLesson("lesson1")).rejects.toThrow("version");
    content.version = 1;
    const exercises = content.unit.lessons[0]!.exercises;
    content.unit.lessons[0]!.exercises = [];
    await expect(loader.loadLesson("lesson1")).rejects.toThrow("Invalid lesson");
    content.unit.lessons[0]!.exercises = exercises;
    expect(await loader.loadLesson("lesson1")).not.toBeNull();
    expect(readJson.mock.calls.filter(([file]) => kind(file) === "unit").length).toBe(3);
  });

  it("preserves oldest-first review order, skips stale ids, deduplicates and caps at ten", async () => {
    const { loader, readJson } = fixture();
    const weak = ["removed", "exercise-11", "exercise-11", ...Array.from({ length: 11 }, (_, i) => `exercise-${i}`)];
    const review = await loader.loadReview(weak);
    expect(review?.id).toBe("review"); expect(review?.xp).toBe(5);
    expect(review?.exercises.map((ex) => ex.id)).toEqual(["exercise-11", ...Array.from({ length: 9 }, (_, i) => `exercise-${i}`)]);
    expect(readJson.mock.calls.filter(([file]) => kind(file) === "unit").length).toBe(1);
  });

  it("loads vocabulary without the index and retries its failures", async () => {
    const { loader, readJson } = fixture();
    readJson.mockRejectedValueOnce(new Error("Offline"));
    await expect(loader.loadVocabulary()).rejects.toThrow("Offline");
    expect(Object.keys((await loader.loadVocabulary()).vocab)).toEqual(["hello"]);
    await loader.loadVocabulary();
    expect(readJson).toHaveBeenCalledTimes(2);
    expect(readJson.mock.calls.every(([file]) => kind(file) === "vocab")).toBe(true);
    expect(loader.index).toBeNull();
  });

  it("restores audio that the bounded cache evicted when its unit or vocabulary is read again", async () => {
    const { loader, files, index, content } = fixture();
    const vocab = files.get(index.vocabFile) as { audio: Record<string, string> };
    vocab.audio = Object.fromEntries(Array.from({ length: 4100 }, (_, i) => ["vocab-" + i, "audio/vocab_" + i + ".mp3"]));
    await loader.loadLesson("lesson1");
    await loader.loadVocabulary();
    expect(loader.audioFor("hello")).toBeUndefined();
    await loader.loadReview(["exercise-0"]);
    expect(loader.audioFor("hello")).toEqual({ file: "audio/hello.mp3", text: "Kumusta" });
    vocab.audio = { phrase: "audio/phrase.mp3" };
    content.audio = Object.fromEntries(Array.from({ length: 4100 }, (_, i) => ["lesson-" + i, "audio/lesson_" + i + ".mp3"]));
  });

  it("blocks unexpected filenames before reading them", async () => {
    const { index, bootstrap, readJson } = fixture(); index.units[0]!.file = "../secrets.json";
    await expect(new CourseContentLoader(bootstrap, readJson).loadLesson("lesson1")).rejects.toThrow("Invalid content file");
    expect(readJson.mock.calls.every(([file]) => kind(file) === "index")).toBe(true);
    const hostile = { ...bootstrap, indexFile: "../index.json" };
    await expect(new CourseContentLoader(hostile, readJson).loadIndex()).rejects.toThrow("Invalid content file");
  });
});
