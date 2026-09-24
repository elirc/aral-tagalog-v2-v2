import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MAX_HEARTS } from "@aral/core";
import { radii, spacing, type as typeScale, useTheme } from "@/theme";

function StatChip({ label, color, children }: { label: string; color: string; children: ReactNode }) {
  const { styles } = useTheme();
  return (
    <View style={styles.statChip} accessible accessibilityRole="text" accessibilityLabel={label}>
      <Text style={[styles.statChipText, { color }]}>{children}</Text>
    </View>
  );
}

function IconButton({ label, glyph, onPress }: { label: string; glyph: string; onPress: () => void }) {
  const { styles } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={2}
      onPress={onPress}
      style={({ pressed }) => [styles.iconButton, pressed && { opacity: 0.6 }]}
    >
      <Text style={{ fontSize: 22 }} importantForAccessibility="no">{glyph}</Text>
    </Pressable>
  );
}

/** Minutes until the next heart as "12 m", for the empty-hearts chip. */
export function formatNextHeart(ms: number | null): string | null {
  if (ms === null) return null;
  return `${Math.max(1, Math.ceil(ms / 60_000))} m`;
}

/**
 * Course-map header: title, level, streak/XP/hearts chips that read as
 * sentences to screen readers, and 44 pt icon buttons. Wraps at large text.
 */
export function Header({
  level,
  streak,
  xp,
  hearts,
  nextHeartMs,
  mode,
  onWords,
  onStats,
  onToggleTheme,
}: {
  level: number;
  streak: number;
  xp: number;
  hearts: number;
  nextHeartMs: number | null;
  mode: "light" | "dark";
  onWords: () => void;
  onStats: () => void;
  onToggleTheme: () => void;
}) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const next = hearts <= 0 ? formatNextHeart(nextHeartMs) : null;
  return (
    <View
      style={{
        paddingTop: insets.top + spacing.xs,
        paddingBottom: spacing.xs,
        paddingLeft: insets.left + spacing.md,
        paddingRight: insets.right + spacing.xs,
        backgroundColor: colors.bg,
        borderBottomWidth: 2,
        borderBottomColor: colors.border,
        gap: spacing.xs,
      }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: spacing.sm }}>
        <Text style={[typeScale.lg, { fontWeight: "800", color: colors.primaryText }]} accessibilityRole="header">Aral</Text>
        <View
          style={{ backgroundColor: colors.primaryFill, borderRadius: radii.pill, paddingHorizontal: spacing.sm, paddingVertical: 2 }}
          accessible
          accessibilityLabel={`Level ${level}`}
        >
          <Text style={[typeScale.xs, { color: colors.onFill, fontWeight: "800" }]}>Lv {level}</Text>
        </View>
        <View style={{ flex: 1 }} />
        <IconButton label="Open phrasebook" glyph="📖" onPress={onWords} />
        <IconButton label="View stats" glyph="📊" onPress={onStats} />
        <IconButton label={mode === "dark" ? "Switch to light theme" : "Switch to dark theme"} glyph="🌓" onPress={onToggleTheme} />
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>
        <StatChip label={`${streak}-day streak`} color={colors.text}>🔥 {streak}</StatChip>
        <StatChip label={`${xp.toLocaleString()} XP`} color={colors.warningText}>⚡ {xp.toLocaleString()}</StatChip>
        <StatChip
          label={`${hearts} of ${MAX_HEARTS} hearts${next ? `, next heart in ${next.replace(" m", " minutes")}` : ""}`}
          color={colors.heartText}
        >
          ❤️ {hearts}/{MAX_HEARTS}{next ? ` · next in ${next}` : ""}
        </StatChip>
      </View>
    </View>
  );
}
