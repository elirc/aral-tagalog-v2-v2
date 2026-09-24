import { Pressable, Text, View } from "react-native";
import type { NextLesson } from "@aral/core";
import { course } from "@/lib/content";
import { radii, spacing, tierColor, useTheme } from "@/theme";

/**
 * The one obvious next action. When hearts are empty the lesson would open
 * straight onto the out-of-hearts screen (M-12), so the CTA offers the
 * practice that earns a heart back instead; the player's gate is unchanged.
 */
export function ContinueHero({
  next,
  started,
  streak,
  outOfHearts,
  practiceTarget,
  nextHeart,
  onOpen,
}: {
  next: NextLesson | null;
  started: boolean;
  streak: number;
  outOfHearts: boolean;
  /** where "practice instead" goes: the review, or a completed lesson; null when there is none */
  practiceTarget: string | null;
  nextHeart: string | null;
  onOpen: (lessonId: string) => void;
}) {
  const { colors, styles } = useTheme();
  if (!next) {
    return (
      <View style={[styles.card, { gap: spacing.xs }]}>
        <Text style={styles.muted}>Course complete</Text>
        <Text style={styles.subtitle} accessibilityRole="header">You finished every lesson! 🏆</Text>
        <Text style={styles.muted}>Replay any lesson below to practice and earn hearts back.</Text>
      </View>
    );
  }
  const lessonNumber = next.unit.lessons.findIndex((lesson) => lesson.id === next.lesson.id) + 1;
  const blocked = outOfHearts && practiceTarget !== null;
  return (
    <View style={[styles.card, { gap: spacing.xs, paddingLeft: spacing.md + 6, overflow: "hidden" }]}>
      <View
        style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: 6, backgroundColor: tierColor(course.tiers, next.unit.tier, colors), borderTopLeftRadius: radii.lg, borderBottomLeftRadius: radii.lg }}
      />
      <Text style={styles.muted}>{started ? "Jump back in" : "Start here"}</Text>
      <Text style={styles.subtitle} accessibilityRole="header">{next.lesson.title}</Text>
      <Text style={styles.muted}>
        Unit {next.unitIndex + 1} · Lesson {lessonNumber} of {next.unit.lessons.length} · {next.unit.title}
        {streak > 0 ? ` · 🔥 ${streak}-day streak` : ""}
      </Text>
      {outOfHearts ? (
        <Text style={[styles.muted, { color: colors.heartText }]}>
          You're out of hearts{nextHeart ? ` — next one in ${nextHeart}` : ""}. Practice earns one back.
        </Text>
      ) : null}
      {outOfHearts && !blocked ? null : (
        <Pressable
          style={[styles.btnPrimary, { marginTop: spacing.sm }]}
          accessibilityRole="button"
          accessibilityLabel={blocked ? "Out of hearts. Practice instead" : `${started ? "Continue" : "Start learning"}: ${next.lesson.title}, plus ${next.lesson.xp} XP`}
          onPress={() => onOpen(blocked ? practiceTarget : next.lesson.id)}
        >
          <Text style={styles.btnPrimaryText}>
            {blocked ? "Out of hearts — practice instead" : `${started ? "Continue" : "Start learning"} +${next.lesson.xp} XP`}
          </Text>
        </Pressable>
      )}
    </View>
  );
}
