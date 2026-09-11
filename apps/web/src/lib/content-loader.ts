import {
  exercisePartition, REVIEW_LESSON_ID, REVIEW_MAX_EXERCISES, PRACTICE_XP,
  type Lesson, type UnitOverview, type WebCourseBootstrap, type WebCourseIndex, type WebUnitContent, type WebVocabContent, type WebReviewIndex,
} from "@aral/core";

type FetchJson = (path: string) => Promise<unknown>;

export async function fetchContentJson(path: string): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const response = await fetch(path, { signal: controller.signal });
    if (!response.ok) throw new Error("Could not load this content. Please retry.");
    return await response.json();
  } catch (error) {
    if (controller.signal.aborted) throw new Error("Content took too long to load. Please retry.");
    throw error;
  } finally { clearTimeout(timer); }
}

const FILE_NAME = /^(index|unit|vocab|review)-[a-f0-9]{20}\.json$/;

/**
 * Public content only: no account state, progress or answers from the learner.
 *
 * Only the bootstrap (a few KB) is compiled into the JavaScript bundle. The
 * unit index — titles and ordering for every unit and lesson — is a hashed,
 * immutable file fetched once through `loadIndex()`; everything that needs it
 * awaits that promise, and synchronous readers (`findLesson`, `index`) see
 * null until it has arrived.
 */
export class CourseContentLoader {
  private readonly lessons = new Map<string, { unitIndex: number; lessonIndex: number }>();
  private readonly units = new Map<number, Promise<WebUnitContent>>();
  private readonly reviews = new Map<number, Promise<WebReviewIndex>>();
  private vocab: Promise<WebVocabContent> | null = null;
  private loaded: WebCourseIndex | null = null;
  private pendingIndex: Promise<WebCourseIndex> | null = null;
  private readonly audio = new Map<string, { file?: string; text?: string | null }>();

  constructor(readonly bootstrap: WebCourseBootstrap, private readonly fetchJson: FetchJson = fetchContentJson) {}

  /** The unit index once `loadIndex()` has resolved; null before that. */
  get index(): WebCourseIndex | null {
    return this.loaded;
  }

  /** Fetch the unit index once; concurrent callers share the request and a failure is never cached. */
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
    return { lesson: unit.lessons[position.lessonIndex]!, unitTitle: unit.title, unitId: unit.id, tier: unit.tier };
  }

  /** Units of the loaded index, or an empty list before it arrives. */
  unitsNow(): Array<UnitOverview & { file: string }> {
    return this.loaded?.units ?? [];
  }

  private async read<T extends object>(file: string, idField: "courseId" | "id" = "courseId"): Promise<T> {
    if (!FILE_NAME.test(file)) throw new Error("Invalid content file.");
    const value = await this.fetchJson(`/_course/web/${file}`) as (T & Record<string, unknown>) | null;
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

  audioFor(ref: string) { return this.audio.get(ref); }
}
