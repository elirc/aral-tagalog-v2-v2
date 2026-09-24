import type { ReactNode } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ACHIEVEMENTS,
  displayStreak,
  earnedAchievementIds,
  levelProgress,
  localDayKey,
} from "@aral/core";
import { BackHeader } from "@/components/BackHeader";
import { ProgressBar } from "@/components/ProgressBar";
import { useCourseIndex } from "@/lib/content";
import { deviceTz, newEventId, useProgress } from "@/lib/progress";
import { font, radii, spacing, useTheme } from "@/theme";

const GOAL_PRESETS = [10, 20, 30, 50] as const;
const WEEKDAY = ["S", "M", "T", "W", "T", "F", "S"] as const;
const CHART_HEIGHT = 80;

/** Weekday initial for a "YYYY-MM-DD" key without relying on Intl. */
function weekdayInitial(dayKey: string): string {
  const [y, m, d] = dayKey.split("-").map(Number);
  return WEEKDAY[new Date(Date.UTC(y!, m! - 1, d!)).getUTCDay()] ?? "";
}

/** The day key `n` calendar days before `todayKey` — pure key math, DST-safe. */
function dayKeyMinus(todayKey: string, n: number): string {
  const [y, m, d] = todayKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, m! - 1, d!) - n * 86_400_000);
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${dt.getUTCFullYear()}-${mm}-${dd}`;
}

function Bar({ pct, color, height = 10, label }: { pct: number; color?: string; height?: number; label: string }) {
  return (
    <View style={{ flexDirection: "row" }}>
      <ProgressBar fraction={pct / 100} color={color} height={height} label={label} />
    </View>
  );
}

function StatTile({ children }: { children: ReactNode }) {
  const { styles } = useTheme();
  // minWidth lets tiles stack one per row at large text sizes instead of clipping
  return <View style={[styles.card, { flexGrow: 1, flexBasis: "46%", minWidth: 150, padding: spacing.sm, gap: spacing.xs }]}>{children}</View>;
}

function TileLabel({ children }: { children: ReactNode }) {
  const { styles } = useTheme();
  return <Text style={styles.muted}>{children}</Text>;
}

function TileValue({ children, color }: { children: ReactNode; color?: string }) {
  const { colors } = useTheme();
  return <Text style={{ fontSize: font.sizeLg, fontWeight: "800", color: color ?? colors.text }}>{children}</Text>;
}

export default function StatsScreen() {
  const insets = useSafeAreaInsets();
  const { colors, styles } = useTheme();
  const { progress, addEvents } = useProgress();
  // unit/course-completion badges need the unit index; empty until it arrives
  const { index, error: indexError, retry: retryIndex } = useCourseIndex();

  const now = Date.now();
  const tz = deviceTz();
  const todayKey = localDayKey(now, tz);

  const { level, xpIntoLevel, xpForNextLevel } = levelProgress(progress.xpTotal);
  const levelPct = xpForNextLevel > 0 ? (xpIntoLevel / xpForNextLevel) * 100 : 100;
  const streak = displayStreak(progress.streak, todayKey);

  const goal = progress.dailyGoalXp;
  const todayXp = progress.xpByDay[todayKey] ?? 0;
  const goalPct = goal > 0 ? (todayXp / goal) * 100 : 0;
  const goalReached = todayXp >= goal && todayXp > 0;

  // derive prior days from todayKey, not `now − 24h·n`: a 23/25-hour DST day
  // would duplicate one key and drop another
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const key = dayKeyMinus(todayKey, 6 - i);
    return { key, xp: progress.xpByDay[key] ?? 0 };
  });
  const maxDayXp = Math.max(1, ...last7.map((d) => d.xp));
  const weekTotal = last7.reduce((sum, d) => sum + d.xp, 0);

  const earned = new Set(earnedAchievementIds(progress, index?.units ?? []));

  const setGoal = (goalXp: number) => {
    if (goalXp === goal) return;
    addEvents([{ id: newEventId(), type: "goal_set", occurredAt: Date.now(), goalXp }]);
  };

  return (
    <View style={styles.screen}>
      <BackHeader title="📊 Stats" />

      <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + spacing.md }]}>
        {/* Stat tiles */}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.md }}>
          <StatTile>
            <TileLabel>Total XP</TileLabel>
            <TileValue color={colors.warningText}>⚡ {progress.xpTotal}</TileValue>
          </StatTile>

          <StatTile>
            <TileLabel>Level</TileLabel>
            <TileValue color={colors.primaryText}>Lv {level}</TileValue>
            <Bar pct={levelPct} label={`Level progress, ${xpIntoLevel} of ${xpForNextLevel} XP`} />
            <Text style={styles.muted}>
              {xpIntoLevel}/{xpForNextLevel} to Lv {level + 1}
            </Text>
          </StatTile>

          <StatTile>
            <TileLabel>Streak</TileLabel>
            <TileValue color={colors.heartText}>🔥 {streak}</TileValue>
            <Text style={styles.muted}>Longest {progress.longestStreak}</Text>
          </StatTile>

          <StatTile>
            <TileLabel>Lessons done</TileLabel>
            <TileValue>📚 {progress.lessonsCompleted}</TileValue>
          </StatTile>

          <StatTile>
            <TileLabel>Perfect lessons</TileLabel>
            <TileValue>✨ {progress.perfectLessons}</TileValue>
          </StatTile>

          <StatTile>
            <TileLabel>Practice runs</TileLabel>
            <TileValue>🔁 {progress.practiceCount}</TileValue>
          </StatTile>
        </View>

        {/* Daily goal */}
        <View style={[styles.card, { gap: spacing.sm }]}>
          <Text style={styles.subtitle}>Daily goal</Text>
          <Text style={styles.body}>
            {todayXp} / {goal} XP today
            {goalReached ? "  🎯" : ""}
          </Text>
          <Bar pct={goalPct} color={goalReached ? colors.primary : colors.warning} height={14} label={`Daily goal, ${todayXp} of ${goal} XP`} />
          <Text style={styles.muted}>Set your daily goal</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
            {GOAL_PRESETS.map((g) => {
              const selected = g === goal;
              return (
                <Pressable
                  key={g}
                  onPress={() => setGoal(g)}
                  accessibilityRole="button"
                  accessibilityLabel={`Daily goal ${g} XP`}
                  accessibilityState={{ selected }}
                  style={{
                    flexGrow: 1,
                    minWidth: 64,
                    minHeight: 44,
                    justifyContent: "center",
                    paddingVertical: 10,
                    borderRadius: radii.md,
                    borderWidth: 2,
                    alignItems: "center",
                    borderColor: selected ? colors.primaryDeep : colors.borderInput,
                    backgroundColor: selected ? colors.primaryFill : colors.bg,
                  }}
                >
                  <Text style={{ fontWeight: "800", color: selected ? colors.onFill : colors.text }}>{selected ? "✓ " : ""}{g}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Last 7 days */}
        <View style={[styles.card, { gap: spacing.sm }]}>
          <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between" }}>
            <Text style={styles.subtitle}>Last 7 days</Text>
            <Text style={styles.muted}>{weekTotal} XP</Text>
          </View>
          <View
            style={{ flexDirection: "row", alignItems: "flex-end", height: CHART_HEIGHT + 24, gap: spacing.xs }}
            accessible
            accessibilityLabel={`XP per day, last 7 days: ${last7.map((d) => `${d.key === todayKey ? "today" : d.key} ${d.xp}`).join(", ")}`}
          >
            {last7.map((d) => {
              const isToday = d.key === todayKey;
              const barH = d.xp === 0 ? 4 : Math.max(6, Math.round((d.xp / maxDayXp) * CHART_HEIGHT));
              return (
                <View key={d.key} style={{ flex: 1, alignItems: "center", justifyContent: "flex-end" }}>
                  <Text style={{ fontSize: 11, color: colors.textMuted, marginBottom: 2 }}>
                    {d.xp > 0 ? d.xp : ""}
                  </Text>
                  <View
                    style={{
                      width: 18,
                      height: barH,
                      borderRadius: radii.sm,
                      backgroundColor: isToday ? colors.primary : d.xp > 0 ? colors.warning : colors.border,
                    }}
                  />
                  <Text
                    style={{
                      marginTop: 4,
                      fontSize: 12,
                      fontWeight: isToday ? "800" : "600",
                      color: isToday ? colors.primary : colors.textMuted,
                    }}
                  >
                    {weekdayInitial(d.key)}
                  </Text>
                </View>
              );
            })}
          </View>
          {weekTotal === 0 && (
            <Text style={styles.muted}>Complete a lesson to start earning XP.</Text>
          )}
        </View>

        {/* Achievements */}
        <View style={styles.card}>
          <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", marginBottom: spacing.xs }}>
            <Text style={styles.subtitle} accessibilityRole="header">Achievements</Text>
            <Text style={styles.muted}>
              {earned.size}/{ACHIEVEMENTS.length}
            </Text>
          </View>
          {indexError && !index ? (
            <Pressable accessibilityRole="button" onPress={retryIndex} style={styles.rowButton}>
              <Text style={[styles.muted, { flex: 1 }]}>Unit badges need the course index — tap to retry.</Text>
            </Pressable>
          ) : null}
          {ACHIEVEMENTS.map((a, i) => {
            const isEarned = earned.has(a.id);
            return (
              <View
                key={a.id}
                accessible
                accessibilityLabel={`${a.title}, ${a.description}, ${isEarned ? "earned" : "locked"}`}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: spacing.md,
                  paddingVertical: spacing.sm,
                  borderTopWidth: i === 0 ? 0 : 1,
                  borderTopColor: colors.border,
                  opacity: isEarned ? 1 : 0.4,
                }}
              >
                <Text style={{ fontSize: 28 }}>{a.emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontWeight: "800", color: colors.text }}>{a.title}</Text>
                  <Text style={styles.muted}>{a.description}</Text>
                </View>
                <Text style={{ fontSize: 18, fontWeight: "800", color: isEarned ? colors.primary : colors.textMuted }}>
                  {isEarned ? "✓" : "🔒"}
                </Text>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}
