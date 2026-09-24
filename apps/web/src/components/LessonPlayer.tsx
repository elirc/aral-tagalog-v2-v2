"use client";

import { useClock } from "@/lib/use-clock";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ACHIEVEMENTS,
  COMBO_MIN,
  currentExercise,
  findNextLesson,
  MAX_HEARTS,
  msUntilNextHeart,
  regenerate,
  sessionProgress,
  startSession,
  submitAnswer,
  type Exercise,
  type Lesson,
  type ProgressEvent,
  type SessionState,
  type UserAnswer,
} from "@aral/core";
import { playAudio } from "@/lib/audio";
import { courseIndexNow, findLesson } from "@/lib/content";
import { describeEnterTarget, enterAction, heartsLossKey } from "@/lib/lesson-keys";
import { buildCompletion, type CompletionSummary } from "@/lib/lesson-summary";
import { deviceTz, newEventId, useProgress } from "@/lib/progress";
import { usePrefetchLesson } from "@/lib/use-prefetch";
import { ArrangeView } from "./exercises/ArrangeView";
import { ChoiceView } from "./exercises/ChoiceView";
import { DialogueView } from "./exercises/DialogueView";
import { FillBlankView } from "./exercises/FillBlankView";
import { MatchView } from "./exercises/MatchView";
import { TapsView } from "./exercises/TapsView";

type Phase =
  | { kind: "answering" }
  | { kind: "feedback"; correct: boolean; correctAnswer: string; next: SessionState; comboXp: number };

/**
 * Whether an exercise's canonical answer is Tagalog, for `lang` on the
 * feedback line. Choice exercises carry no direction, so they stay unmarked
 * (undefined) rather than guessing.
 */
function answerIsTagalog(exercise: Exercise): boolean | undefined {
  switch (exercise.type) {
    case "listen":
    case "fill_blank":
    case "dialogue":
    case "arrange":
      return true;
    case "translate_taps":
      return exercise.direction === "base_to_target";
    default:
      return undefined;
  }
}

/**
 * Drives a lesson session from @aral/core. `practice` runs (replaying a
 * completed lesson) don't cost hearts and refill one on completion (GAM-03).
 */
export function LessonPlayer({ lesson, practice }: { lesson: Lesson; practice: boolean }) {
  const router = useRouter();
  const { progress, addEvents } = useProgress();
  const [session, setSession] = useState<SessionState>(() => startSession(lesson));
  const [phase, setPhase] = useState<Phase>({ kind: "answering" });
  const [answer, setAnswer] = useState<UserAnswer | null>(null);
  const [attempt, setAttempt] = useState(0); // remounts exercise views on retry
  const [summary, setSummary] = useState<CompletionSummary | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const [quitOpen, setQuitOpen] = useState(false);
  const completionSent = useRef(false);
  const continueRef = useRef<HTMLButtonElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const quitRef = useRef<HTMLButtonElement>(null);
  const keepGoingRef = useRef<HTMLButtonElement>(null);
  const quitTitleId = useId();
  const quitDescId = useId();

  const clockNow = useClock();
  const hearts = regenerate(progress.hearts, clockNow).hearts;
  const exercise = currentExercise(session);
  const total = lesson.exercises.length;

  // Replays the "lost" pulse once per heart lost (never on regen): the key
  // only changes on a decrease, and a new key remounts the counter.
  const heartAnim = useRef({ prev: hearts, key: 0 });
  if (heartAnim.current.prev !== hearts) {
    heartAnim.current = { prev: hearts, key: heartsLossKey(heartAnim.current.prev, hearts, heartAnim.current.key) };
  }

  // keyboard flow: swapping Check → Continue (and remounting the exercise on
  // advance) would otherwise drop focus to <body> on every transition
  useEffect(() => {
    if (quitOpen) return;
    if (phase.kind === "feedback") continueRef.current?.focus();
    else cardRef.current?.focus();
    // quitOpen deliberately not a dependency: closing the dialog restores
    // focus to the quit button, not the card
  }, [phase.kind, attempt]);

  useEffect(() => {
    if (quitOpen) keepGoingRef.current?.focus();
  }, [quitOpen]);

  /**
   * Record the completion exactly once, synchronously in the handler that
   * finished the session, so the summary (and its XP number) is final on the
   * completion screen's first paint. Event handlers are not double-invoked by
   * StrictMode; the ref guards Continue-mashing and a second finisher.
   */
  const complete = (finished: SessionState, pending: ProgressEvent[] = []) => {
    if (completionSent.current) return;
    completionSent.current = true;
    const { event, summary: built } = buildCompletion({
      session: finished,
      progress,
      // a lesson can only be loaded after the index, so this is never empty in practice
      units: courseIndexNow()?.units ?? [],
      practice,
      now: Date.now(),
      tz: deviceTz(),
      eventId: newEventId(),
      pending,
    });
    setSummary(built);
    addEvents([event]);
  };

  const check = () => {
    if (!exercise || answer === null || phase.kind !== "answering") return;
    const outcome = submitAnswer(session, answer);
    if (!outcome.correct && !practice) {
      addEvents([{ id: newEventId(), type: "hearts_lost", occurredAt: Date.now(), count: 1 }]);
    }
    if (exercise.audio && outcome.correct) playAudio(exercise.audio);
    // one live region, one line per answer (the footer itself is not live)
    setAnnouncement(
      outcome.correct
        ? outcome.state.combo >= COMBO_MIN
          ? `Correct. Combo ${outcome.state.combo}.`
          : "Correct."
        : outcome.correctAnswer
          ? `Not quite. Correct answer: ${outcome.correctAnswer}`
          : "Not quite.",
    );
    setPhase({
      kind: "feedback",
      correct: outcome.correct,
      correctAnswer: outcome.correctAnswer,
      next: outcome.state,
      comboXp: outcome.comboXpGained,
    });
  };

  const advance = () => {
    if (phase.kind !== "feedback") return;
    if (phase.next.done) complete(phase.next);
    setSession(phase.next);
    setPhase({ kind: "answering" });
    setAnswer(null);
    setAnnouncement("");
    setAttempt((n) => n + 1);
  };

  const completeMatch = (mistakes: number) => {
    const outcome = submitAnswer(session, "", mistakes);
    const pending: ProgressEvent[] =
      mistakes > 0 && !practice && hearts > 0
        ? [{ id: newEventId(), type: "hearts_lost", occurredAt: Date.now(), count: Math.min(mistakes, hearts) }]
        : [];
    if (pending.length > 0) addEvents(pending);
    if (outcome.state.done) complete(outcome.state, pending);
    setSession(outcome.state);
    setAnswer(null);
    setAttempt((n) => n + 1);
  };

  const requestQuit = () => {
    // nothing to lose yet: leave without asking
    if (session.solved === 0 && session.mistakes === 0) router.push("/");
    else setQuitOpen(true);
  };
  const cancelQuit = () => {
    setQuitOpen(false);
    quitRef.current?.focus();
  };

  // Enter drives the whole flow from the keyboard; lib/lesson-keys.ts holds
  // the rules. The listener is attached once; a ref keeps the handler's
  // closures fresh without re-subscribing every render.
  const keyHandler = useRef<(e: KeyboardEvent) => void>(() => {});
  keyHandler.current = (e: KeyboardEvent) => {
    if (e.key !== "Enter" || e.repeat || e.isComposing || quitOpen || session.done) return;
    const target = describeEnterTarget(e.target instanceof Element ? e.target : null);
    const action = enterAction(target, phase.kind, answer !== null);
    if (action === "continue") {
      e.preventDefault();
      advance();
    } else if (action === "check") {
      e.preventDefault();
      check();
    }
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keyHandler.current(e);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // The next lesson, once this one is done — for the button and an idle prefetch.
  const next = useMemo(() => {
    if (!session.done) return null;
    const index = courseIndexNow();
    return index
      ? findNextLesson(index.units, [...progress.completedLessonIds, lesson.id], {
          tiers: index.tiers, unlockedTierIds: progress.unlockedTierIds,
        }, findLesson(lesson.id)?.tier)
      : null;
  }, [session.done, progress.completedLessonIds, progress.unlockedTierIds, lesson.id]);
  // never during a running session: bandwidth belongs to its audio
  usePrefetchLesson(session.done ? next?.lesson.id : null);

  if (session.done) {
    // set in the same handler that finished the session, so never null here
    if (!summary) return null;
    return (
      <div className="center-card">
        <p className="big-emoji" aria-hidden>{summary.perfect ? "🏆" : "🎉"}</p>
        <h2>{summary.perfect ? "Perfect lesson!" : "Lesson complete!"}</h2>
        <p>
          +{summary.xp} XP
          {summary.perfect && !practice ? " (includes perfect bonus)" : ""}
          {practice ? " · +1 ❤️ for practicing" : ""}
        </p>
        <p className="completion-stats">
          {Math.round(summary.accuracy * 100)}% accuracy · {summary.answered} exercise{summary.answered === 1 ? "" : "s"}
          {summary.mistakes > 0 ? ` · ${summary.mistakes} mistake${summary.mistakes === 1 ? "" : "s"} to review` : " · no mistakes"}
        </p>
        {summary.comboXp > 0 && (
          <p className="combo-summary">
            🔥 Best combo {summary.maxCombo} — <strong>+{summary.comboXp} XP</strong> from the streak of
            correct answers
          </p>
        )}
        {summary.leveledUpTo && (
          <p className="levelup" role="status">
            ⬆️ Level up! You reached <strong>Lv {summary.leveledUpTo}</strong>
          </p>
        )}
        {summary.goalMet ? (
          <p className="completion-goal met">Daily goal met! 🎯</p>
        ) : (
          <p className="completion-goal">
            {summary.todayXp}/{summary.goal} XP toward today&apos;s goal
          </p>
        )}
        {summary.questsCompleted.length > 0 && (
          <div className="unlocked">
            <p className="unlocked-title">
              ✅ Quest{summary.questsCompleted.length > 1 ? "s" : ""} complete!
            </p>
            <div className="unlocked-list">
              {summary.questsCompleted.map((q) => (
                <div className="unlocked-item" key={q.def.id}>
                  <span className="emoji" aria-hidden>{q.def.emoji}</span>
                  <span>
                    <span className="t">{q.def.title}</span>
                    <br />
                    <span className="d">
                      {q.def.description} · +{q.def.rewardXp} XP
                    </span>
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
        {summary.newlyUnlocked.length > 0 && (
          <div className="unlocked">
            <p className="unlocked-title">
              🎉 New achievement{summary.newlyUnlocked.length > 1 ? "s" : ""} unlocked!
            </p>
            <div className="unlocked-list">
              {summary.newlyUnlocked.map((id) => {
                const a = ACHIEVEMENTS.find((x) => x.id === id);
                if (!a) return null;
                return (
                  <div className="unlocked-item" key={id}>
                    <span className="emoji" aria-hidden>{a.emoji}</span>
                    <span>
                      <span className="t">{a.title}</span>
                      <br />
                      <span className="d">{a.description}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
        <div className="completion-actions">
          {next && <Link href={`/lesson/${next.lesson.id}`} className="btn btn-primary">Next lesson: {next.lesson.title}</Link>}
          <Link href="/" className="btn btn-ghost">Back to course</Link>
        </div>
      </div>
    );
  }

  // gate only between exercises: when the last heart is lost, the user must
  // still see the feedback for the mistake that cost it before this screen
  if (!practice && hearts <= 0 && phase.kind === "answering") {
    const ms = msUntilNextHeart(progress.hearts, clockNow);
    return (
      <div className="center-card">
        <p className="big-emoji" aria-hidden>💔</p>
        <h2>You're out of hearts</h2>
        <p>Practice a completed lesson to earn one back, or wait for hearts to regenerate.</p>
        {ms !== null && <p className="exercise-hint">Next heart in ~{Math.max(1, Math.ceil(ms / 60_000))} min</p>}
        <Link href="/" className="btn btn-primary">
          Back to course
        </Link>
      </div>
    );
  }

  if (!exercise) return null;

  const disabled = phase.kind === "feedback";
  const key = `${exercise.id}-${attempt}`;
  const pct = Math.round(sessionProgress(session) * 100);
  const answerLang = answerIsTagalog(exercise) ? "fil" : undefined;

  return (
    <div className="player">
      <div className="player-top">
        <button ref={quitRef} type="button" className="player-quit" aria-label="Quit lesson" onClick={requestQuit}>
          <span aria-hidden>✕</span>
        </button>
        <div
          className="progress-track"
          role="progressbar"
          aria-label="Lesson progress"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          aria-valuetext={`${session.solved} of ${total} exercises`}
        >
          <div className="progress-fill" style={{ width: `${pct}%` }} />
        </div>
        <span
          key={heartAnim.current.key}
          className={`hearts${heartAnim.current.key > 0 ? " lost" : ""}`}
          role="img"
          aria-label={practice ? "Practice session, hearts are safe" : `${hearts} of ${MAX_HEARTS} hearts`}
        >
          {practice ? "practice" : `❤️ ${hearts}/${MAX_HEARTS}`}
        </span>
      </div>

      {quitOpen && (
        <div
          className="quit-dialog"
          role="alertdialog"
          aria-labelledby={quitTitleId}
          aria-describedby={quitDescId}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              cancelQuit();
            }
          }}
        >
          <p className="quit-title" id={quitTitleId}>Quit this lesson?</p>
          <p className="quit-desc" id={quitDescId}>
            Progress in this lesson is lost{practice ? "." : "; hearts you already lost stay lost."}
          </p>
          <div className="placement-actions">
            <button ref={keepGoingRef} type="button" className="btn btn-primary" onClick={cancelQuit}>
              Keep going
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => router.push("/")}>
              Quit
            </button>
          </div>
        </div>
      )}

      <p className="lesson-context">{lesson.title} <span>· {pct}% complete</span></p>

      {/* the slot always takes its height so the card never jumps when a combo
          starts or breaks; the badge is visual — the status line speaks it */}
      <div className="combo-slot">
        {session.combo >= COMBO_MIN && (
          <p className="combo-badge" aria-hidden>
            🔥 Combo ×{session.combo}
            {!practice && <span> · +1 XP each</span>}
          </p>
        )}
      </div>

      <div
        className="exercise-card"
        ref={cardRef}
        tabIndex={-1}
        role="group"
        aria-label={`Exercise ${Math.min(session.solved + 1, total)} of ${total}`}
      >
        {exercise.type === "choice" && (
          <ChoiceView key={key} exercise={exercise} onAnswerChange={setAnswer} disabled={disabled} />
        )}
        {(exercise.type === "translate_taps" || exercise.type === "listen") && (
          <TapsView key={key} exercise={exercise} onAnswerChange={setAnswer} disabled={disabled} />
        )}
        {exercise.type === "arrange" && (
          <ArrangeView key={key} exercise={exercise} onAnswerChange={setAnswer} disabled={disabled} />
        )}
        {exercise.type === "dialogue" && (
          <DialogueView key={key} exercise={exercise} onAnswerChange={setAnswer} disabled={disabled} onSubmit={check} />
        )}
        {exercise.type === "fill_blank" && (
          <FillBlankView key={key} exercise={exercise} onAnswerChange={setAnswer} disabled={disabled} onSubmit={check} />
        )}
        {exercise.type === "match_pairs" && <MatchView key={key} exercise={exercise} onComplete={completeMatch} />}
      </div>

      <p className="sr-only" role="status">{announcement}</p>

      {exercise.type !== "match_pairs" && (
        <div className={`player-footer ${phase.kind === "feedback" ? (phase.correct ? "correct" : "wrong") : "neutral"}`}>
          {phase.kind === "feedback" ? (
            <>
              <p className="result-line">
                {phase.correct ? "Nice!" : "Not quite."}
                {phase.correct && phase.comboXp > 0 && <small>Combo bonus +{phase.comboXp} XP</small>}
                {!phase.correct && phase.correctAnswer && (
                  <small>
                    Correct answer: <span lang={answerLang}>{phase.correctAnswer}</span>
                  </small>
                )}
              </p>
              <button ref={continueRef} className="btn btn-primary btn-block" onClick={advance}>
                Continue
              </button>
            </>
          ) : (
            <button className="btn btn-primary btn-block" disabled={answer === null} onClick={check}>
              Check
            </button>
          )}
        </div>
      )}
    </div>
  );
}
