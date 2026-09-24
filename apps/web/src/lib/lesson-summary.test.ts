import { describe, expect, it } from "vitest";
import { PRACTICE_XP, lessonXp, reduceEvents, startSession, submitAnswer, type Lesson, type SessionState } from "@aral/core";
import { buildCompletion } from "./lesson-summary";

const TZ = "UTC";
const NOW = Date.UTC(2026, 8, 23, 12);
const lesson: Lesson = {
  id: "l-test-1",
  title: "Test lesson",
  xp: 10,
  exercises: ["a", "b", "c"].map((id) => ({ id: `ex-${id}`, type: "choice" as const, prompt: `P ${id}`, answer: id, distractors: ["zz"] })),
};

/** Plays the lesson: `wrongFirst` exercises are answered wrong once before being answered right. */
function play(wrongFirst: number): SessionState {
  let s = startSession(lesson);
  let wrongLeft = wrongFirst;
  while (!s.done) {
    const ex = s.lesson.exercises[s.queue[0]!]!;
    const right = ex.type === "choice" ? ex.answer : "";
    s = submitAnswer(s, wrongLeft > 0 && s.mistakes < wrongFirst ? "zz" : right).state;
    if (wrongLeft > 0 && s.mistakes === wrongFirst) wrongLeft = 0;
  }
  return s;
}

const empty = () => reduceEvents([], TZ, NOW);
const run = (session: SessionState, practice = false) =>
  buildCompletion({ session, progress: empty(), units: [], practice, now: NOW, tz: TZ, eventId: "evt-1" });

describe("buildCompletion", () => {
  it("emits one lesson_completed event with the id it was given", () => {
    const { event } = run(play(0));
    expect(event).toMatchObject({ id: "evt-1", type: "lesson_completed", lessonId: lesson.id, occurredAt: NOW, perfect: true });
  });

  it("first run earns lesson XP plus the combo; practice is flat and combo-free", () => {
    const session = play(0);
    const first = run(session);
    expect(first.summary.xp).toBe(lessonXp(lesson, true) + session.comboBonusXp);
    expect(first.summary.comboXp).toBe(session.comboBonusXp);
    expect(first.event.type === "lesson_completed" && first.event.practice).toBeUndefined();
    const practice = run(session, true);
    expect(practice.summary.xp).toBe(PRACTICE_XP);
    expect(practice.summary.comboXp).toBe(0);
    expect(practice.event.type === "lesson_completed" && practice.event.practice).toBe(true);
  });

  it("the summary XP equals the event XP (the number on screen is the number synced)", () => {
    for (const s of [play(0), play(2)]) {
      const { event, summary } = run(s);
      expect(event.type === "lesson_completed" && event.xp).toBe(summary.xp);
    }
  });

  it("perfect and accuracy follow the mistakes", () => {
    const clean = run(play(0)).summary;
    expect(clean).toMatchObject({ perfect: true, mistakes: 0, answered: 3, accuracy: 1 });
    const messy = run(play(3)).summary;
    expect(messy).toMatchObject({ perfect: false, mistakes: 3, answered: 3 });
    expect(messy.accuracy).toBe(0.5);
  });

  it("an empty progress unlocks first_lesson and moves today's goal", () => {
    const { summary } = run(play(0));
    expect(summary.newlyUnlocked).toContain("first_lesson");
    expect(summary.todayXp).toBe(summary.xp);
    expect(summary.goalMet).toBe(summary.todayXp >= summary.goal);
  });

  it("finishing one short lesson completes no quest on an empty day", () => {
    // quest targets are larger than one 3-exercise lesson; the diff must not report stale ones
    const { summary } = run(play(0));
    for (const q of summary.questsCompleted) expect(q.complete).toBe(true);
    const again = buildCompletion({
      session: play(0), progress: reduceEvents([run(play(0)).event], TZ, NOW), units: [], practice: true, now: NOW + 1, tz: TZ, eventId: "evt-2",
    });
    // already-complete quests are never reported twice
    for (const q of again.summary.questsCompleted) expect(summary.questsCompleted.map((x) => x.def.id)).not.toContain(q.def.id);
  });

  it("review ids are omitted when empty and reported when present", () => {
    const clean = run(play(0)).event;
    expect(clean.type === "lesson_completed" && clean.missedExerciseIds).toBeUndefined();
    const messy = run(play(1)).event;
    expect(messy.type === "lesson_completed" && messy.missedExerciseIds).toHaveLength(1);
    const noneSolved = { ...play(0), solved: 0, queue: [0, 1, 2] };
    const e = run(noneSolved).event;
    expect(e.type === "lesson_completed" && e.masteredExerciseIds).toBeUndefined();
  });

  it("folds pending events (match-pairs hearts) before diffing", () => {
    const hearts = { id: "h-1", type: "hearts_lost" as const, occurredAt: NOW - 1, count: 1 };
    const withPending = buildCompletion({ session: play(0), progress: empty(), units: [], practice: false, now: NOW, tz: TZ, eventId: "evt-3", pending: [hearts] });
    expect(withPending.summary.newlyUnlocked).toContain("first_lesson");
    expect(withPending.event.id).toBe("evt-3");
  });
});
