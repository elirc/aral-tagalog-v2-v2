import { useEffect, useRef, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { REVIEW_LESSON_ID, type Lesson } from "@aral/core";
import { LessonPlayer } from "@/components/LessonPlayer";
import { findLesson, isLessonUnlocked, loadLesson, loadReview, useCourseIndex } from "@/lib/content";
import { useProgress } from "@/lib/progress";
import { spacing, useTheme } from "@/theme";

export default function LessonScreen() {
  const { lessonId } = useLocalSearchParams<{ lessonId: string }>();
  return <LessonSession key={lessonId} lessonId={lessonId} />;
}

function Notice({ emoji, title, body, action, onAction }: { emoji?: string; title: string; body?: string; action: string; onAction: () => void }) {
  const { styles } = useTheme();
  return (
    <SafeAreaView style={styles.screen}>
      <View style={[styles.card, { alignItems: "center", gap: spacing.sm, margin: spacing.md }]}>
        {emoji ? <Text style={{ fontSize: 56 }}>{emoji}</Text> : null}
        <Text style={styles.subtitle}>{title}</Text>
        {body ? <Text style={[styles.body, { textAlign: "center" }]}>{body}</Text> : null}
        <Pressable style={[styles.btnPrimary, { alignSelf: "stretch" }]} accessibilityRole="button" onPress={onAction}>
          <Text style={styles.btnPrimaryText}>{action}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

// Expo can reuse this route when its params change. Reset all captured state
// for each lesson, while keeping it stable through that lesson's completion.
function LessonSession({ lessonId }: { lessonId: string }) {
  const router = useRouter();
  const { styles, colors } = useTheme();
  const { progress } = useProgress();
  const { index, error: indexError, retry: retryIndex } = useCourseIndex();

  const isReview = lessonId === REVIEW_LESSON_ID;
  const found = !isReview && lessonId && index ? findLesson(lessonId) : null;
  const unlocked = isReview || Boolean(found && isLessonUnlocked(lessonId, progress.completedLessonIds, progress.unlockedTierIds));
  // Snapshot intent once. Completing the lesson changes completedLessonIds and
  // weakExerciseIds; a live recompute would flip practice status or reshuffle
  // a review mid-session and rewrite the summary already on screen.
  const entry = useRef<{ practice: boolean; weakIds: string[] } | null>(null);
  if (index && unlocked && !entry.current) {
    entry.current = { practice: isReview || progress.completedLessonIds.includes(lessonId), weakIds: [...progress.weakExerciseIds] };
  }
  const [loaded, setLoaded] = useState<{ lesson: Lesson | null } | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!index || !unlocked || !entry.current) return;
    let active = true;
    setError(false);
    const pending = isReview ? loadReview(entry.current.weakIds) : loadLesson(lessonId);
    void pending.then((lesson) => { if (active) setLoaded({ lesson }); }).catch(() => { if (active) setError(true); });
    return () => { active = false; };
  }, [lessonId, index, unlocked, isReview, retry]);

  const back = () => router.dismissTo("/");
  if (indexError && !index) return <Notice title="Could not load the course" body="Check your connection and try again." action="Retry" onAction={retryIndex} />;
  if (!index) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={{ padding: spacing.xl, alignItems: "center" }} accessibilityRole="progressbar" accessibilityLabel="Loading lesson">
          <ActivityIndicator color={colors.primary} />
        </View>
      </SafeAreaView>
    );
  }
  if (!isReview && !found) return <Notice title="Lesson not found" action="Back to course" onAction={back} />;
  // review skips the unlock check: it's a pseudo-lesson outside the course path
  if (!unlocked) return <Notice title="Finish earlier lessons first" action="Back to course" onAction={back} />;
  if (error) return <Notice title="Could not load this lesson" body="Check your connection and try again." action="Retry" onAction={() => setRetry((n) => n + 1)} />;
  if (!loaded) {
    return (
      <SafeAreaView style={styles.screen}>
        <View style={{ padding: spacing.xl, alignItems: "center", gap: spacing.sm }} accessibilityRole="progressbar" accessibilityLabel="Loading lesson">
          <ActivityIndicator color={colors.primary} />
          <Text style={styles.muted}>{isReview ? "Preparing your review…" : found?.lesson.title}</Text>
        </View>
      </SafeAreaView>
    );
  }
  if (!loaded.lesson) {
    return <Notice emoji="🧹" title="Nothing to review" body="Mistakes you make in lessons collect here so you can practice them again." action="Back to course" onAction={back} />;
  }
  // Review sessions are always practice: no hearts lost, one refilled at the end.
  return (
    <SafeAreaView style={styles.screen} edges={["top", "bottom"]}>
      <LessonPlayer key={loaded.lesson.id} lesson={loaded.lesson} practice={entry.current!.practice} />
    </SafeAreaView>
  );
}
