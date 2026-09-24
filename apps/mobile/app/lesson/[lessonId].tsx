import { useEffect, useRef, useState } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { REVIEW_LESSON_ID, type Lesson } from "@aral/core";
import { LessonPlayer } from "@/components/LessonPlayer";
import { Skeleton, StateView } from "@/components/StateView";
import { findLesson, isLessonUnlocked, loadLesson, loadReview, useCourseIndex } from "@/lib/content";
import { useProgress } from "@/lib/progress";
import { spacing, useTheme } from "@/theme";

export default function LessonScreen() {
  const { lessonId } = useLocalSearchParams<{ lessonId: string }>();
  return <LessonSession key={lessonId} lessonId={lessonId} />;
}

function Notice({ emoji, title, body, action, onAction, error = false }: { emoji?: string; title: string; body?: string; action: string; onAction: () => void; error?: boolean }) {
  const { styles } = useTheme();
  return (
    <SafeAreaView style={styles.screen}>
      <StateView kind={error ? "error" : "empty"} emoji={emoji} title={title} body={body} action={action} onAction={onAction} />
    </SafeAreaView>
  );
}

// Expo can reuse this route when its params change. Reset all captured state
// for each lesson, while keeping it stable through that lesson's completion.
function LessonSession({ lessonId }: { lessonId: string }) {
  const router = useRouter();
  const { styles } = useTheme();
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
  if (indexError && !index) return <Notice error title="Could not load the course" body="Check your connection and try again." action="Retry" onAction={retryIndex} />;
  if (!index) {
    return (
      <SafeAreaView style={styles.screen}>
        <StateView kind="loading" label="Loading lesson" cards={1} />
      </SafeAreaView>
    );
  }
  if (!isReview && !found) return <Notice title="Lesson not found" action="Back to course" onAction={back} />;
  // review skips the unlock check: it's a pseudo-lesson outside the course path
  if (!unlocked) return <Notice title="Finish earlier lessons first" action="Back to course" onAction={back} />;
  if (error) return <Notice error title="Could not load this lesson" body="Check your connection and try again." action="Retry" onAction={() => setRetry((n) => n + 1)} />;
  if (!loaded) {
    return (
      <SafeAreaView style={styles.screen}>
        <View
          style={{ padding: spacing.md, gap: spacing.md }}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={isReview ? "Preparing your review" : `Loading ${found?.lesson.title ?? "lesson"}`}
          accessibilityState={{ busy: true }}
        >
          <View style={{ flexDirection: "row", gap: spacing.sm, alignItems: "center" }}>
            <Skeleton width={44} height={44} />
            <Skeleton height={14} />
          </View>
          <Text style={styles.subtitle}>{isReview ? "Preparing your review…" : found?.lesson.title}</Text>
          <View style={[styles.card, { gap: spacing.sm }]}>
            <Skeleton width="60%" height={22} />
            <Skeleton height={44} />
            <Skeleton height={44} />
          </View>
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
