import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Animated, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from "react-native";
import {
  ACHIEVEMENTS,
  COMBO_MIN,
  currentExercise,
  INTERSTITIAL_EVERY_N_LESSONS,
  isPerfect,
  MAX_HEARTS,
  msUntilNextHeart,
  regenerate,
  sessionProgress,
  startSession,
  submitAnswer,
  type Exercise,
  type Lesson,
  type SessionState,
  type UnitOverview,
  type UserAnswer,
} from "@aral/core";
import { useReducedMotion, usePrevious } from "@/lib/a11y";
import { ads } from "@/lib/ads";
import { playAudio } from "@/lib/audio";
import { buildCompletionEvent, completionSummary, type CompletionSummary } from "@/lib/completion";
import { courseIndexNow } from "@/lib/content";
import { deviceTz, newEventId, useProgress } from "@/lib/progress";
import { hit, radii, spacing, useTheme } from "@/theme";
import { FeedbackSheet, type ComboInfo } from "./FeedbackSheet";
import { ProgressBar } from "./ProgressBar";
import { ArrangeView } from "./exercises/ArrangeView";
import { ChoiceView } from "./exercises/ChoiceView";
import { DialogueView } from "./exercises/DialogueView";
import { FillBlankView } from "./exercises/FillBlankView";
import { MatchView } from "./exercises/MatchView";
import { TapsView } from "./exercises/TapsView";

const NO_UNITS: UnitOverview[] = [];

type Phase =
  | { kind: "answering" }
  | { kind: "feedback"; correct: boolean; correctAnswer: string; next: SessionState; combo: ComboInfo | null };

/** Whether an exercise's canonical answer is Tagalog; null when the type doesn't say. */
function answerIsTagalog(exercise: Exercise): boolean | null {
  switch (exercise.type) {
    case "translate_taps": return exercise.direction === "base_to_target";
    case "listen":
    case "arrange":
    case "fill_blank":
    case "dialogue": return true;
    default: return null; // choice carries no direction flag; match has no single answer
  }
}

/** The hearts count as a chip that pulses when a heart is lost. */
function HeartsChip({ hearts, practice }: { hearts: number; practice: boolean }) {
  const { colors, styles } = useTheme();
  const reduceMotion = useReducedMotion();
  const previous = usePrevious(hearts);
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    if (practice || reduceMotion || previous === undefined || hearts >= previous) return;
    const pulse = Animated.sequence([
      Animated.timing(scale, { toValue: 1.25, duration: 120, useNativeDriver: true }),
      Animated.timing(scale, { toValue: 1, duration: 130, useNativeDriver: true }),
    ]);
    pulse.start();
    return () => pulse.stop();
  }, [hearts, previous, practice, reduceMotion, scale]);
  const label = practice ? "Practice: no hearts at stake" : `${hearts} of ${MAX_HEARTS} hearts`;
  return (
    <Animated.View
      accessible
      accessibilityRole="text"
      accessibilityLabel={label}
      style={[styles.statChip, { transform: [{ scale }] }]}
    >
      <Text style={[styles.statChipText, { color: colors.heartText }]}>
        {practice ? "Practice" : `❤️ ${hearts}/${MAX_HEARTS}`}
      </Text>
    </Animated.View>
  );
}

export function LessonPlayer({ lesson, practice }: { lesson: Lesson; practice: boolean }) {
  const router = useRouter();
  const { colors, styles } = useTheme();
  const { progress, addEvents, unsavedCount } = useProgress();
  const [session, setSession] = useState<SessionState>(() => startSession(lesson));
  const [phase, setPhase] = useState<Phase>({ kind: "answering" });
  const [answer, setAnswer] = useState<UserAnswer | null>(null);
  const [attempt, setAttempt] = useState(0);
  const completionSent = useRef(false);

  // a lesson can only be loaded after the index, so this is never empty in practice
  const units = courseIndexNow()?.units ?? NO_UNITS;
  const [summary, setSummary] = useState<CompletionSummary | null>(null);

  const hearts = regenerate(progress.hearts, Date.now()).hearts;
  const exercise = currentExercise(session);

  // Record the completion event exactly once (the ref guards re-runs when
  // `progress` changes after the write), and compute the summary by folding
  // the event onto the progress it is about to join. The write goes through
  // the provider's queue: it never throws, and a failed write is retried, so
  // the summary never shows XP that silently wasn't recorded (M-03).
  useEffect(() => {
    if (!session.done || completionSent.current) return;
    completionSent.current = true;
    const now = Date.now();
    const event = buildCompletionEvent({ session, lessonId: lesson.id, practice, now, id: newEventId() });
    const next = completionSummary({ event, session, practice, before: progress, units, timeZone: deviceTz(), now });
    addEvents([event]);
    setSummary(next);
    // GAM-04: interstitial cadence — noop until the AdMob provider lands
    const completions = progress.completedLessonIds.length + 1;
    if (!practice && completions % INTERSTITIAL_EVERY_N_LESSONS === 0) void ads.showInterstitial();
  }, [session, lesson, practice, addEvents, progress, units]);

  if (session.done) {
    const perfect = isPerfect(session);
    const goal = summary?.goal ?? progress.dailyGoalXp;
    const todayXp = summary?.todayXp ?? 0;
    const goalReached = summary?.goalReached ?? false;
    const newlyUnlocked = (summary?.newlyUnlocked ?? [])
      .map((id) => ACHIEVEMENTS.find((a) => a.id === id))
      .filter((a): a is (typeof ACHIEVEMENTS)[number] => Boolean(a));

    return (
      <ScrollView contentContainerStyle={{ padding: spacing.md, paddingBottom: spacing.xl }}>
        <View style={[styles.card, { alignItems: "center", gap: spacing.sm }]}>
          <Text style={{ fontSize: 56 }} importantForAccessibility="no" accessibilityElementsHidden>{perfect ? "🏆" : "🎉"}</Text>
          <Text style={styles.subtitle} accessibilityRole="header">{perfect ? "Perfect lesson!" : "Lesson complete!"}</Text>

          {summary ? (
            <View style={{ alignSelf: "stretch", gap: spacing.xs }} accessible accessibilityLabel={
              `${summary.totalXp} XP earned: ${summary.lines.map((line) => `${line.label} ${line.xp}`).join(", ")}${practice ? ", plus one heart for practicing" : ""}`
            }>
              {summary.lines.map((line) => (
                <View key={line.label} style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <Text style={styles.body}>{line.label}</Text>
                  <Text style={[styles.body, { fontWeight: "700" }]}>+{line.xp}</Text>
                </View>
              ))}
              <View style={{ flexDirection: "row", justifyContent: "space-between", borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.xs }}>
                <Text style={[styles.body, { fontWeight: "800" }]}>Total</Text>
                <Text style={[styles.body, { fontWeight: "800", color: colors.warningText }]}>+{summary.totalXp} XP</Text>
              </View>
              {practice ? <Text style={styles.muted}>+1 ❤️ for practicing</Text> : null}
            </View>
          ) : null}

          {unsavedCount > 0 && (
            <Text style={[styles.muted, { color: colors.dangerText }]} accessibilityLiveRegion="polite">
              Saving your progress… it will be kept and retried automatically.
            </Text>
          )}

          {summary?.leveledUpTo != null && (
            <View style={{ alignSelf: "stretch", padding: spacing.sm, borderRadius: radii.md, backgroundColor: colors.correctBg }}>
              <Text style={{ fontWeight: "800", color: colors.text, textAlign: "center" }}>
                ⬆️ Level up! You reached Lv {summary.leveledUpTo}
              </Text>
            </View>
          )}

          <View style={{ alignSelf: "stretch", gap: spacing.xs, marginTop: spacing.xs }}>
            <Text style={styles.muted}>
              Daily goal · {todayXp}/{goal} XP{goalReached ? "  🎯 reached!" : ""}
            </Text>
            <View style={{ flexDirection: "row" }}>
              <ProgressBar
                fraction={goal > 0 ? todayXp / goal : 1}
                label={`Daily goal, ${todayXp} of ${goal} XP`}
                color={goalReached ? colors.primary : colors.warning}
              />
            </View>
          </View>

          {summary && newlyUnlocked.length > 0 && (
            <View style={{ alignSelf: "stretch", gap: spacing.sm, marginTop: spacing.sm }}>
              <Text style={{ fontWeight: "800", color: colors.text, textAlign: "center" }} accessibilityRole="header">
                Achievement{newlyUnlocked.length > 1 ? "s" : ""} unlocked!
              </Text>
              {newlyUnlocked.map((a) => (
                <View
                  key={a.id}
                  accessible
                  style={{ flexDirection: "row", alignItems: "center", gap: spacing.md, padding: spacing.sm, borderRadius: radii.md, backgroundColor: colors.correctBg }}
                >
                  <Text style={{ fontSize: 28 }}>{a.emoji}</Text>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontWeight: "800", color: colors.text }}>{a.title}</Text>
                    <Text style={[styles.muted, { color: colors.text }]}>{a.description}</Text>
                  </View>
                </View>
              ))}
            </View>
          )}

          <Pressable style={[styles.btnPrimary, { alignSelf: "stretch" }]} accessibilityRole="button" onPress={() => router.dismissTo("/")}>
            <Text style={styles.btnPrimaryText}>Continue</Text>
          </Pressable>
        </View>
      </ScrollView>
    );
  }

  // gate only between exercises: when the last heart is lost, the user must
  // still see the feedback for the mistake that cost it before this screen
  if (!practice && hearts <= 0 && phase.kind === "answering") {
    const ms = msUntilNextHeart(progress.hearts, Date.now());
    return (
      <View style={[styles.card, { alignItems: "center", gap: spacing.sm, margin: spacing.md }]}>
        <Text style={{ fontSize: 56 }} importantForAccessibility="no" accessibilityElementsHidden>💔</Text>
        <Text style={styles.subtitle} accessibilityRole="header">You're out of hearts</Text>
        <Text style={[styles.body, { textAlign: "center" }]}>
          Practice a completed lesson to earn one back, or wait for hearts to regenerate.
        </Text>
        {ms !== null && (
          <Text style={styles.muted}>Next heart in ~{Math.max(1, Math.ceil(ms / 60_000))} min</Text>
        )}
        <Pressable style={[styles.btnPrimary, { alignSelf: "stretch" }]} accessibilityRole="button" onPress={() => router.dismissTo("/")}>
          <Text style={styles.btnPrimaryText}>Back to course</Text>
        </Pressable>
      </View>
    );
  }

  if (!exercise) return null;

  const check = () => {
    if (answer === null || phase.kind !== "answering") return;
    const outcome = submitAnswer(session, answer);
    if (!outcome.correct && !practice) {
      addEvents([{ id: newEventId(), type: "hearts_lost", occurredAt: Date.now(), count: 1 }]);
    }
    if (exercise.audio && outcome.correct) void playAudio(exercise.audio);
    const combo = outcome.correct && outcome.state.combo >= COMBO_MIN
      ? { combo: outcome.state.combo, gained: practice ? 0 : outcome.comboXpGained }
      : null;
    setPhase({ kind: "feedback", correct: outcome.correct, correctAnswer: outcome.correctAnswer, next: outcome.state, combo });
  };

  const completeMatch = (mistakes: number) => {
    const outcome = submitAnswer(session, "", mistakes);
    if (mistakes > 0 && !practice) {
      addEvents([
        { id: newEventId(), type: "hearts_lost", occurredAt: Date.now(), count: Math.min(mistakes, hearts) },
      ]);
    }
    setSession(outcome.state);
    setAnswer(null);
    setAttempt((n) => n + 1);
  };

  const advance = () => {
    if (phase.kind !== "feedback") return;
    setSession(phase.next);
    setPhase({ kind: "answering" });
    setAnswer(null);
    setAttempt((n) => n + 1);
  };

  const disabled = phase.kind === "feedback";
  const key = `${exercise.id}-${attempt}`;
  const done = Math.round(sessionProgress(session) * 100);

  return (
    // keep the Check/Continue footer reachable while the fill-blank TextInput
    // has the keyboard up: the footer lives outside the ScrollView
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs }}>
        <Pressable
          onPress={() => router.dismissTo("/")}
          accessibilityRole="button"
          accessibilityLabel="Quit lesson"
          hitSlop={4}
          style={styles.iconButton}
        >
          <Text style={{ fontSize: 22, color: colors.textMuted }} importantForAccessibility="no">✕</Text>
        </Pressable>
        <ProgressBar fraction={done / 100} label={`Lesson progress, ${done} percent`} />
        <HeartsChip hearts={hearts} practice={practice} />
      </View>

      {/* persistTaps: without it the first tap on Check only dismisses the keyboard */}
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: spacing.md, paddingBottom: spacing.xl }}>
        <View style={styles.card}>
          {exercise.type === "choice" && (
            <ChoiceView key={key} exercise={exercise} seed={attempt} onAnswerChange={setAnswer} disabled={disabled} />
          )}
          {(exercise.type === "translate_taps" || exercise.type === "listen") && (
            <TapsView key={key} exercise={exercise} onAnswerChange={setAnswer} disabled={disabled} />
          )}
          {exercise.type === "arrange" && (
            <ArrangeView key={key} exercise={exercise} onAnswerChange={setAnswer} disabled={disabled} />
          )}
          {exercise.type === "dialogue" && (
            <DialogueView key={key} exercise={exercise} onAnswerChange={setAnswer} disabled={disabled} />
          )}
          {exercise.type === "fill_blank" && (
            <FillBlankView key={key} exercise={exercise} onAnswerChange={setAnswer} disabled={disabled} />
          )}
          {exercise.type === "match_pairs" && (
            <MatchView key={key} exercise={exercise} seed={attempt} onComplete={completeMatch} />
          )}
        </View>
      </ScrollView>

      {exercise.type !== "match_pairs" && (
        phase.kind === "feedback" ? (
          <FeedbackSheet
            key={key}
            correct={phase.correct}
            correctAnswer={phase.correctAnswer}
            answerIsTagalog={answerIsTagalog(exercise)}
            combo={phase.combo}
            onContinue={advance}
          />
        ) : (
          <View style={{ padding: spacing.md, paddingTop: spacing.sm }}>
            <Pressable
              style={[styles.btnPrimary, { minHeight: hit + 8 }, answer === null && styles.btnPrimaryDisabled]}
              disabled={answer === null}
              accessibilityRole="button"
              accessibilityHint={answer === null ? "Choose an answer first" : undefined}
              onPress={check}
            >
              <Text style={[styles.btnPrimaryText, answer === null && styles.btnPrimaryTextDisabled]}>Check</Text>
            </Pressable>
          </View>
        )
      )}
    </KeyboardAvoidingView>
  );
}
