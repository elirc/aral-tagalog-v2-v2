import { describe, expect, it } from "vitest";
import {
  PRACTICE_XP,
  REVIEW_LESSON_ID,
  reduceEvents,
  startSession,
  submitAnswer,
  type Lesson,
  type SessionState,
} from "@aral/core";
import { buildCompletionEvent, completionSummary } from "./completion";

const choice = (n: number) => ({ id: `ex${n}`, type: "choice" as const, prompt: `Q${n}`, answer: "tama", distractors: ["mali"] });
const lesson = (xp = 12, count = 4): Lesson => ({ id: "l1", title: "Hello", xp, exercises: Array.from({ length: count }, (_, i) => choice(i + 1)) });

/** Play a session: `true` answers right, `false` wrong (a wrong answer is re-queued and then answered right). */
function play(l: Lesson, answers: boolean[]): SessionState {
  let s = startSession(l);
  for (const right of answers) s = submitAnswer(s, right ? "tama" : "mali").state;
  while (!s.done) s = submitAnswer(s, "tama").state;
  return s;
}

const TZ = "UTC";
const NOW = Date.UTC(2026, 8, 23, 12);
const fresh = () => reduceEvents([], TZ, NOW);
const sum = (lines: { xp: number }[]) => lines.reduce((n, l) => n + l.xp, 0);

describe("completion event", () => {
  it("first-time perfect with a combo: every field present", () => {
    const session = play(lesson(), [true, true, true, true]);
    expect(buildCompletionEvent({ session, lessonId: "l1", practice: false, now: NOW, id: "e1" })).toEqual({
      id: "e1", type: "lesson_completed", lessonId: "l1", occurredAt: NOW, perfect: true,
      xp: 12 + 5 + session.comboBonusXp, maxCombo: 4, masteredExerciseIds: ["ex1", "ex2", "ex3", "ex4"],
    });
    expect(session.comboBonusXp).toBe(2);
  });

  it("imperfect: records the miss apart from the mastered ones", () => {
    const session = play(lesson(), [false]);
    const event = buildCompletionEvent({ session, lessonId: "l1", practice: false, now: NOW, id: "e2" });
    expect(event).toMatchObject({ perfect: false, xp: 12 + session.comboBonusXp, missedExerciseIds: ["ex1"] });
    expect(event).not.toHaveProperty("practice");
    expect(event.masteredExerciseIds).toEqual(["ex2", "ex3", "ex4"]);
  });

  it("practice: flat XP and the practice flag", () => {
    const session = play(lesson(), [true, true, true, true]);
    const event = buildCompletionEvent({ session, lessonId: "l1", practice: true, now: NOW, id: "e3" });
    expect(event).toMatchObject({ practice: true, xp: PRACTICE_XP });
  });

  it("omits empty lists", () => {
    const session = play(lesson(10, 1), [false]);
    const event = buildCompletionEvent({ session, lessonId: "l1", practice: false, now: NOW, id: "e4" });
    expect(session.maxCombo).toBe(1); // the retried answer counts
    expect(event.maxCombo).toBe(1);
    expect(event).not.toHaveProperty("masteredExerciseIds");
    expect(event).not.toHaveProperty("practice");
  });

  it("review lesson: practice with mastered ids", () => {
    const review: Lesson = { ...lesson(PRACTICE_XP, 2), id: REVIEW_LESSON_ID };
    const session = play(review, [true, true]);
    const event = buildCompletionEvent({ session, lessonId: REVIEW_LESSON_ID, practice: true, now: NOW, id: "e5" });
    expect(event).toMatchObject({ lessonId: REVIEW_LESSON_ID, practice: true, xp: PRACTICE_XP, masteredExerciseIds: ["ex1", "ex2"] });
  });
});

describe("completion summary (XP breakdown)", () => {
  it("first-time perfect with combo: lesson + perfect + combo lines sum to what the reducer credits", () => {
    const session = play(lesson(), [true, true, true, true]);
    const event = buildCompletionEvent({ session, lessonId: "l1", practice: false, now: NOW, id: "e1" });
    const before = fresh();
    const s = completionSummary({ event, session, practice: false, before, units: [], timeZone: TZ, now: NOW });
    expect(s.lines.slice(0, 3)).toEqual([
      { label: "Lesson", xp: 12 }, { label: "Perfect bonus", xp: 5 }, { label: "Combo (best ×4)", xp: 2 },
    ]);
    expect(sum(s.lines)).toBe(s.totalXp);
    expect(s.totalXp).toBe(reduceEvents([event], TZ, NOW, before).xpTotal - before.xpTotal);
  });

  it("first-time imperfect: no perfect line", () => {
    const session = play(lesson(), [false]);
    const event = buildCompletionEvent({ session, lessonId: "l1", practice: false, now: NOW, id: "e2" });
    const s = completionSummary({ event, session, practice: false, before: fresh(), units: [], timeZone: TZ, now: NOW });
    expect(s.lines.map((l) => l.label)).not.toContain("Perfect bonus");
    expect(sum(s.lines)).toBe(s.totalXp);
  });

  it("practice: one flat practice line", () => {
    const session = play(lesson(), [true, true, true, true]);
    const event = buildCompletionEvent({ session, lessonId: "l1", practice: true, now: NOW, id: "e3" });
    const s = completionSummary({ event, session, practice: true, before: fresh(), units: [], timeZone: TZ, now: NOW });
    expect(s.lines[0]).toEqual({ label: "Practice", xp: PRACTICE_XP });
    expect(sum(s.lines)).toBe(s.totalXp);
  });

  it("a replay the reducer clamps shows as practice, never the claimed first-time XP", () => {
    const session = play(lesson(), [true, true, true, true]);
    const first = buildCompletionEvent({ session, lessonId: "l1", practice: false, now: NOW - 1000, id: "e0" });
    const before = reduceEvents([first], TZ, NOW);
    const event = buildCompletionEvent({ session, lessonId: "l1", practice: false, now: NOW, id: "e1" });
    const s = completionSummary({ event, session, practice: false, before, units: [], timeZone: TZ, now: NOW });
    expect(s.lines[0]).toEqual({ label: "Practice", xp: PRACTICE_XP });
  });

  it("credits a daily-quest reward as its own line", () => {
    // quests rotate by day: find a day whose set pays out on one big perfect lesson
    let found = false;
    for (let d = 0; d < 60 && !found; d++) {
      const now = NOW + d * 86_400_000;
      const session = play(lesson(100), [true, true, true, true]);
      const event = buildCompletionEvent({ session, lessonId: "l1", practice: false, now, id: `q${d}` });
      const before = reduceEvents([], TZ, now);
      const s = completionSummary({ event, session, practice: false, before, units: [], timeZone: TZ, now });
      const quest = s.lines.find((l) => l.label === "Daily quest reward");
      if (!quest) continue;
      found = true;
      const after = reduceEvents([event], TZ, now, before);
      expect(quest.xp).toBe(Object.values(after.dayStats)[0]!.questXp);
      expect(sum(s.lines)).toBe(s.totalXp);
      expect(s.totalXp).toBe(event.xp + quest.xp);
    }
    expect(found).toBe(true);
  });

  it("reports goal progress and level-ups from the folded progress", () => {
    const session = play(lesson(100), [true, true, true, true]);
    const event = buildCompletionEvent({ session, lessonId: "l1", practice: false, now: NOW, id: "e9" });
    const s = completionSummary({ event, session, practice: false, before: fresh(), units: [], timeZone: TZ, now: NOW });
    expect(s.todayXp).toBe(s.totalXp);
    expect(s.goalReached).toBe(true);
    expect(s.leveledUpTo).not.toBeNull();
  });
});
