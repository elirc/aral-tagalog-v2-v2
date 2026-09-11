import { describe, expect, it } from "vitest";
import { exercisePartition } from "./content-index";
import { CONTENT_FILE_NAME, sequentialContentNamer, splitCourseBundle } from "./content-split";
import { CourseContentLoader } from "./content-loader";
import type { CourseBundle } from "./types";

const bundle: CourseBundle = {
  id: "en-tl", version: 7, baseLang: "en", targetLang: "tl", title: "Test course",
  units: [{ id: "u1", title: "Greetings", tier: "a", tip: "A tip", lessons: [{
    id: "l1", title: "Hello", xp: 10,
    exercises: [{ id: "custom-id", type: "choice", prompt: "Choose", answer: "Canonical answer", distractors: ["Other"], audio: "hello" }],
  }] }, { id: "u2", title: "Next", tier: "a", lessons: [{ id: "l2", title: "Next lesson", xp: 20, exercises: [{ id: "l2-ex1", type: "match_pairs", pairs: [{ left: "a", right: "b" }] }] }] }],
  vocab: { hello: { id: "hello", lemma: "Kumusta", translation: "Hello", audio: "greeting" } },
  audio: { hello: "audio/hello.mp3", greeting: "audio/greeting.mp3", unused: "audio/unused.mp3" },
  audioTexts: { hello: "Kumusta", unused: "Unused text" },
};

describe("on-device content split", () => {
  it("names files sequentially in the shape every loader accepts, and round-trips through the loader", async () => {
    const { bootstrap, index, files } = splitCourseBundle(bundle, sequentialContentNamer());
    for (const name of files.keys()) expect(name).toMatch(CONTENT_FILE_NAME);
    expect(new Set(files.keys()).size).toBe(files.size);
    expect(JSON.parse(files.get(bootstrap.indexFile)!)).toEqual(index);
    const loader = new CourseContentLoader(bootstrap, async (file) => JSON.parse(files.get(file)!));
    expect(await loader.loadLesson("l2")).toEqual(bundle.units[1]!.lessons[0]);
    expect(loader.audioFor("hello")).toBeUndefined(); // only unit 2 read so far
    expect((await loader.loadReview(["custom-id"]))?.exercises.map((ex) => ex.id)).toEqual(["custom-id"]);
    expect(loader.audioFor("hello")).toEqual({ file: "audio/hello.mp3", text: "Kumusta" });
    expect(Object.keys((await loader.loadVocabulary()).vocab)).toEqual(["hello"]);
  });

  it("keeps exercises out of the index and partitions every exercise id", () => {
    const { index, files } = splitCourseBundle(bundle, sequentialContentNamer());
    expect(JSON.stringify(index)).not.toContain("Canonical answer");
    bundle.units.forEach((unit, unitIndex) => unit.lessons.forEach((lesson) => lesson.exercises.forEach((exercise) => {
      const lookup = JSON.parse(files.get(index.reviewFiles[exercisePartition(exercise.id)]!)!);
      expect(lookup.unitsByExercise[exercise.id]).toBe(unitIndex);
    })));
  });
});
