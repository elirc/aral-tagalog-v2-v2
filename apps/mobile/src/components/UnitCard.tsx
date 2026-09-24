import { memo } from "react";
import { Pressable, Text, View } from "react-native";
import type { UnitOverview } from "@aral/core";
import { radii, spacing, useTheme } from "@/theme";

/**
 * One unit on the course map. Memoised with primitive/stable props so the 30 s
 * clock and unrelated state don't re-render every mounted row (M-05). Each
 * unlocked lesson is one ≥44 pt button whose label says its number, title and
 * state; locked lessons are announced as locked.
 */
export const UnitCard = memo(function UnitCard({
  unit,
  position,
  tierTitle,
  tierAccent,
  done,
  playable,
  nextLessonId,
  onOpen,
}: {
  unit: UnitOverview;
  /** 0-based position in the whole course */
  position: number;
  tierTitle: string | null;
  tierAccent: string;
  done: ReadonlySet<string>;
  playable: ReadonlySet<string>;
  nextLessonId: string | undefined;
  onOpen: (lessonId: string) => void;
}) {
  const { colors, styles } = useTheme();
  return (
    <View style={styles.card}>
      {tierTitle ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.xs }}>
          <View style={{ width: 8, height: 8, borderRadius: radii.pill, backgroundColor: tierAccent }} />
          <Text style={styles.sectionTitle}>{tierTitle}</Text>
        </View>
      ) : null}
      <Text style={styles.subtitle} accessibilityRole="header">
        Unit {position + 1}: {unit.title}
      </Text>
      {unit.description ? <Text style={[styles.muted, { marginBottom: spacing.sm }]}>{unit.description}</Text> : null}
      {unit.tip ? (
        <View style={{ flexDirection: "row", gap: spacing.sm, backgroundColor: colors.accentSoft, borderRadius: radii.md, padding: spacing.sm, marginBottom: spacing.sm }}>
          <Text importantForAccessibility="no" accessibilityElementsHidden>💡</Text>
          <Text style={[styles.muted, { flex: 1, color: colors.text }]} accessibilityLabel={`Tip: ${unit.tip}`}>{unit.tip}</Text>
        </View>
      ) : null}
      {unit.lessons.map((lesson, i) => {
        const isDone = done.has(lesson.id);
        const isNext = lesson.id === nextLessonId;
        // derived once per progress snapshot; the lesson route checks access again
        const locked = !playable.has(lesson.id);
        const state = isDone ? "completed" : isNext ? "up next" : locked ? "locked" : "available";
        const content = (
          <>
            <View
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: isDone ? colors.warningSoft : isNext ? colors.primaryFill : colors.bgMuted,
                borderWidth: 2,
                borderColor: isDone ? colors.warning : isNext ? colors.primaryDeep : colors.border,
              }}
            >
              <Text style={{ color: isNext ? colors.onFill : colors.text, fontWeight: "800" }}>{isDone ? "★" : isNext ? "▶" : locked ? "🔒" : i + 1}</Text>
            </View>
            <Text style={[styles.body, { fontWeight: "600", flex: 1, color: locked ? colors.textMuted : colors.text }]}>{lesson.title}</Text>
            {!locked ? (
              <View style={[styles.btnPrimary, styles.btnSmall, { minHeight: 36 }]}>
                <Text style={styles.btnPrimaryText}>{isDone ? "Practice" : "Start"}</Text>
              </View>
            ) : null}
          </>
        );
        const rowStyle = { minHeight: 56, flexDirection: "row" as const, alignItems: "center" as const, gap: spacing.sm, paddingVertical: spacing.xs, borderTopWidth: 1, borderTopColor: colors.border };
        const label = `Lesson ${i + 1}, ${lesson.title}, ${state}`;
        return locked ? (
          <View key={lesson.id} style={rowStyle} accessible accessibilityLabel={label} accessibilityState={{ disabled: true }}>
            {content}
          </View>
        ) : (
          <Pressable
            key={lesson.id}
            style={({ pressed }) => [rowStyle, pressed && { opacity: 0.7 }]}
            accessibilityRole="button"
            accessibilityLabel={label}
            accessibilityHint={isDone ? "Practice this lesson" : "Start this lesson"}
            onPress={() => onOpen(lesson.id)}
          >
            {content}
          </Pressable>
        );
      })}
    </View>
  );
});
