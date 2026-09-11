import type { Lesson, UnitOverview, WebCourseBootstrap, WebCourseIndex, WebUnitContent, WebVocabContent, WebReviewIndex } from "./types";
import { exercisePartition } from "./content-index";
import { CONTENT_FILE_NAME } from "./content-split";
import { REVIEW_LESSON_ID, REVIEW_MAX_EXERCISES } from "./review";
import { PRACTICE_XP } from "./xp";

/** Reads one split-content file by name (a fetch on web, a require or SQLite row on mobile). */
export type ContentReader = (file: string) => Promise<unknown>;

/**
 * Loads split course content on demand. Public content only: no account
 * state, progress or answers from the learner.
 *
 * Only the bootstrap (a few KB) is compiled into a client. The unit index —
 * titles and ordering for every unit and lesson — is read once through
 * `loadIndex()`; everything that needs it awaits that promise, and
 * synchronous readers (`findLesson`, `index`) see null until it has arrived.
 * Concurrent requests for one file share a promise; a failure is never cached,
 * so a retry really retries. Caches are bounded so long sessions stay small.
 */
export class CourseContentLoader {
  private readonly lessons = new Map<string, { unitIndex: number; lessonIndex: number }>();
  private readonly units = new Map<number, Promise<WebUnitContent>>();
  private readonly reviews = new Map<number, Promise<WebReviewIndex>>();
  private vocab: Promise<WebVocabContent> | null = null;
  private loaded: WebCourseIndex | null = null;
  private pendingIndex: Promise<WebCourseIndex> | null = null;
  private readonly audio = new Map<string, { file?: string; text?: string | null }>();

  constructor(readonly bootstrap: WebCourseBootstrap, private readonly readJson: ContentReader) {}

  /** The unit index once `loadIndex()` has resolved; null before that. */
  get index(): WebCourseIndex | null {
    return this.loaded;
  }

  loadIndex(): Promise<WebCourseIndex> {
    if (this.loaded) return Promise.resolve(this.loaded);
    if (this.pendingIndex) return this.pendingIndex;
    const pending = this.read<WebCourseIndex>(this.bootstrap.indexFile, "id").then((value) => {
      if (!Array.isArray(value.units) || typeof value.vocabFile !== "string" || !Array.isArray(value.reviewFiles))
        throw new Error("Invalid course index. Please retry.");
      if (value.units.length !== this.bootstrap.unitCount) throw new Error("Invalid course index. Please retry.");
      const lessons = new Map<string, { unitIndex: number; lessonIndex: number }>();
      value.units.forEach((unit, unitIndex) => {
        if (!unit || typeof unit.id !== "string" || !Array.isArray(unit.lessons)) throw new Error("Invalid course index. Please retry.");
        unit.lessons.forEach((lesson, lessonIndex) => lessons.set(lesson.id, { unitIndex, lessonIndex }));
      });
      this.lessons.clear();
      for (const [id, position] of lessons) this.lessons.set(id, position);
      this.loaded = value;
      return value;
    });
    this.pendingIndex = pending;
    void pending.catch(() => { if (this.pendingIndex === pending) this.pendingIndex = null; });
    return pending;
  }

  /** Synchronous lookup against the loaded index; null when unknown or not loaded yet. */
  findLesson(id: string) {
    const position = this.lessons.get(id);
    if (!position || !this.loaded) return null;
    const unit = this.loaded.units[position.unitIndex]!;
    return { lesson: unit.lessons[position.lessonIndex]!, unitTitle: unit.title, unitId: unit.id, unitIndex: position.unitIndex, tier: unit.tier };
  }

  /** Units of the loaded index, or an empty list before it arrives. */
  unitsNow(): Array<UnitOverview & { file: string }> {
    return this.loaded?.units ?? [];
  }

  private async read<T extends object>(file: string, idField: "courseId" | "id" = "courseId"): Promise<T> {
    if (!CONTENT_FILE_NAME.test(file)) throw new Error("Invalid content file.");
    const value = await this.readJson(file) as (T & Record<string, unknown>) | null;
    if (!value || value[idField] !== this.bootstrap.id || value.version !== this.bootstrap.version)
      throw new Error("This content version is unavailable. Reload the app and retry.");
    return value;
  }

  private rememberAudio(audio: Record<string, string>, texts: Record<string, string | null> = {}) {
    for (const ref of new Set([...Object.keys(audio), ...Object.keys(texts)])) {
      this.audio.delete(ref);
      this.audio.set(ref, { file: audio[ref], text: texts[ref] });
    }
    // Enough for many lessons; don't rebuild a whole-course audio map after long sessions.
    while (this.audio.size > 4096) this.audio.delete(this.audio.keys().next().value!);
  }

  private loadUnit(unitIndex: number): Promise<WebUnitContent> {
    const cached = this.units.get(unitIndex);
    if (cached) return cached.then((value) => { this.rememberAudio(value.audio, value.audioTexts); return value; });
    const summary = this.loaded?.units[unitIndex];
    if (!summary) return Promise.reject(new Error("Unit not found."));
    const pending = this.read<WebUnitContent>(summary.file).then((value) => {
      if (value.unit?.id !== summary.id || !Array.isArray(value.unit.lessons) || !value.audio || !value.audioTexts)
        throw new Error("Invalid lesson content. Please retry.");
      if (value.unit.lessons.length !== summary.lessons.length || value.unit.lessons.some((lesson, i) =>
        lesson.id !== summary.lessons[i]?.id || !Array.isArray(lesson.exercises) || lesson.exercises.length === 0))
        throw new Error("Invalid lesson content. Please retry.");
      this.rememberAudio(value.audio, value.audioTexts);
      return value;
    });
    this.units.set(unitIndex, pending);
    // Failed responses are never sticky: Retry must actually make a new request.
    void pending.catch(() => { if (this.units.get(unitIndex) === pending) this.units.delete(unitIndex); });
    while (this.units.size > 20) this.units.delete(this.units.keys().next().value!);
    return pending;
  }

  async loadLesson(id: string): Promise<Lesson | null> {
    await this.loadIndex();
    const position = this.lessons.get(id);
    if (!position) return null;
    const content = await this.loadUnit(position.unitIndex);
    const lesson = content.unit.lessons[position.lessonIndex];
    if (!lesson || lesson.id !== id || !Array.isArray(lesson.exercises) || lesson.exercises.length === 0)
      throw new Error("Lesson content is unavailable. Please retry.");
    this.rememberAudio(content.audio, content.audioTexts);
    return lesson;
  }

  loadVocabulary(): Promise<WebVocabContent> {
    if (!this.vocab) {
      const pending = this.read<WebVocabContent>(this.bootstrap.vocabFile).then((value) => {
        if (!value.vocab || Array.isArray(value.vocab) || !value.audio) throw new Error("Invalid phrasebook content.");
        this.rememberAudio(value.audio);
        return value;
      });
      this.vocab = pending;
      void pending.catch(() => { if (this.vocab === pending) this.vocab = null; });
    }
    return this.vocab.then((value) => { this.rememberAudio(value.audio); return value; });
  }

  private loadReviewIndex(partition: number): Promise<WebReviewIndex> {
    const cached = this.reviews.get(partition);
    if (cached) return cached;
    const file = this.bootstrap.reviewFiles[partition];
    if (!file) return Promise.reject(new Error("Review index is unavailable."));
    const pending = this.read<WebReviewIndex>(file).then((value) => {
      if (!value.unitsByExercise || Array.isArray(value.unitsByExercise)) throw new Error("Invalid review index.");
      return value;
    });
    this.reviews.set(partition, pending);
    void pending.catch(() => { if (this.reviews.get(partition) === pending) this.reviews.delete(partition); });
    return pending;
  }

  /** A practice lesson from the oldest weak exercises that still exist (REV-01), or null. */
  async loadReview(weakIds: string[]): Promise<Lesson | null> {
    const ids = [...new Set(weakIds)];
    if (ids.length === 0) return null;
    const index = await this.loadIndex();
    const exercises: Lesson["exercises"] = [];
    // Windows of ten bound concurrent reads and stop once the short session is full.
    for (let offset = 0; offset < ids.length && exercises.length < REVIEW_MAX_EXERCISES; offset += REVIEW_MAX_EXERCISES) {
      const window = ids.slice(offset, offset + REVIEW_MAX_EXERCISES);
      const found = await Promise.all(window.map(async (id) => {
        const lookup = await this.loadReviewIndex(exercisePartition(id));
        if (!Object.hasOwn(lookup.unitsByExercise, id)) return null;
        const unitIndex = lookup.unitsByExercise[id];
        if (!Number.isInteger(unitIndex) || unitIndex! < 0 || unitIndex! >= index.units.length) return null;
        const content = await this.loadUnit(unitIndex!);
        return content.unit.lessons.flatMap((lesson) => lesson.exercises).find((exercise) => exercise.id === id) ?? null;
      }));
      for (const exercise of found) if (exercise && exercises.length < REVIEW_MAX_EXERCISES) exercises.push(exercise);
    }
    return exercises.length ? { id: REVIEW_LESSON_ID, title: "Review mistakes", xp: PRACTICE_XP, exercises } : null;
  }

  /** Audio file/text for a ref seen in any loaded unit or the vocabulary. */
  audioFor(ref: string) { return this.audio.get(ref); }
}
