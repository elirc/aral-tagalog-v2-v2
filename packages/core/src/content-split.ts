import type { CourseBundle, WebCourseBootstrap, WebCourseIndex, WebUnitContent, WebVocabContent, WebReviewIndex } from "./types";
import { exercisePartition, REVIEW_INDEX_PARTITIONS } from "./content-index";

/** Names an emitted file from its kind and serialized body (e.g. a content hash, or a counter). */
export type ContentFileNamer = (kind: "index" | "unit" | "vocab" | "review", json: string) => string;

/**
 * Split a compiled course into the small files clients actually load: a
 * bootstrap (metadata + filenames), a unit index (titles and ordering), one
 * file per unit with its exercises and audio, the vocabulary, and partitioned
 * exercise-id lookups for mistake review.
 *
 * Pure: the compiler names files by content hash (immutable CDN caching); the
 * mobile app names them sequentially when it splits a downloaded bundle on
 * device. Both then read them through `CourseContentLoader`.
 */
export function splitCourseBundle(
  bundle: CourseBundle,
  name: ContentFileNamer,
): { bootstrap: WebCourseBootstrap; index: WebCourseIndex; files: Map<string, string> } {
  const files = new Map<string, string>();
  const add = (kind: Parameters<ContentFileNamer>[0], value: unknown) => {
    const json = JSON.stringify(value);
    const file = name(kind, json);
    files.set(file, json);
    return file;
  };
  const reviews: WebReviewIndex[] = Array.from({ length: REVIEW_INDEX_PARTITIONS }, () => ({
    courseId: bundle.id, version: bundle.version, unitsByExercise: Object.create(null) as Record<string, number>,
  }));
  const units = bundle.units.map((unit, unitIndex) => {
    const refs = new Set<string>();
    for (const lesson of unit.lessons) for (const exercise of lesson.exercises) {
      reviews[exercisePartition(exercise.id)]!.unitsByExercise[exercise.id] = unitIndex;
      if (exercise.audio) refs.add(exercise.audio);
    }
    const audio = Object.fromEntries([...refs].filter((ref) => Object.hasOwn(bundle.audio, ref)).map((ref) => [ref, bundle.audio[ref]!]));
    const audioTexts = Object.fromEntries([...refs].map((ref) => [ref, bundle.audioTexts?.[ref] ?? null]));
    const payload: WebUnitContent = { courseId: bundle.id, version: bundle.version, unit, audio, audioTexts };
    return {
      id: unit.id, title: unit.title, tier: unit.tier, description: unit.description, tip: unit.tip,
      lessons: unit.lessons.map(({ id, title, xp }) => ({ id, title, xp })),
      file: add("unit", payload),
    };
  });
  const vocabRefs = new Set(Object.values(bundle.vocab).map((entry) => entry.audio).filter((ref): ref is string => Boolean(ref)));
  const vocab: WebVocabContent = {
    courseId: bundle.id, version: bundle.version, vocab: bundle.vocab,
    audio: Object.fromEntries([...vocabRefs].filter((ref) => Object.hasOwn(bundle.audio, ref)).map((ref) => [ref, bundle.audio[ref]!])),
  };
  const index: WebCourseIndex = {
    id: bundle.id, version: bundle.version, title: bundle.title, baseLang: bundle.baseLang, targetLang: bundle.targetLang,
    tiers: bundle.tiers, units, vocabFile: add("vocab", vocab), reviewFiles: reviews.map((review) => add("review", review)),
  };
  // The index is itself a payload; only the bootstrap is compiled into a client.
  const bootstrap: WebCourseBootstrap = {
    id: bundle.id, version: bundle.version, title: bundle.title, baseLang: bundle.baseLang, targetLang: bundle.targetLang,
    tiers: bundle.tiers, indexFile: add("index", index), vocabFile: index.vocabFile, reviewFiles: index.reviewFiles,
    unitCount: units.length, lessonCount: units.reduce((n, unit) => n + unit.lessons.length, 0),
  };
  return { bootstrap, index, files };
}

/** Filenames every loader accepts: kind prefix, 20 hex characters, `.json`. */
export const CONTENT_FILE_NAME = /^(index|unit|vocab|review)-[a-f0-9]{20}\.json$/;

/** A namer for on-device splitting: no hashing, just unique 20-hex-digit sequence numbers. */
export function sequentialContentNamer(): ContentFileNamer {
  let next = 0;
  return (kind) => `${kind}-${(next++).toString(16).padStart(20, "0")}.json`;
}
