import { Pressable, ScrollView, Text, View } from "react-native";
import type { TierStatus } from "@aral/core";
import { course } from "@/lib/content";
import { radii, spacing, tierColor, useTheme } from "@/theme";

/** Difficulty tracks as selectable chips: selected and locked are announced, not just coloured. */
export function TrackSelector({
  tracks,
  activeTier,
  onSelect,
}: {
  tracks: TierStatus[];
  activeTier: string | undefined;
  onSelect: (tierId: string) => void;
}) {
  const { colors, styles } = useTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }} accessibilityRole="tablist">
      {tracks.map((track) => {
        const selected = activeTier === track.tier.id;
        const percent = Math.round(track.fraction * 100);
        return (
          <Pressable
            key={track.tier.id}
            accessibilityRole="tab"
            accessibilityLabel={`${track.tier.title}, ${track.unlocked ? `${percent}% complete` : "locked"}`}
            accessibilityState={{ selected }}
            onPress={() => onSelect(track.tier.id)}
            style={[styles.chip, selected && styles.chipSelected]}
          >
            <View style={{ width: 8, height: 8, borderRadius: radii.pill, backgroundColor: tierColor(course.tiers, track.tier.id, colors) }} />
            <Text style={styles.chipText}>
              {track.unlocked ? "" : "🔒 "}{track.tier.title}
            </Text>
            {track.unlocked ? <Text style={[styles.chipText, { color: colors.textMuted }]}>{percent}%</Text> : null}
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
