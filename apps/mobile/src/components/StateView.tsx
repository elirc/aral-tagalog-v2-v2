import { Pressable, Text, View, type DimensionValue } from "react-native";
import { spacing, useTheme } from "@/theme";

/** A grey placeholder block shaped like the content that is loading. */
export function Skeleton({ width = "100%", height = 16 }: { width?: DimensionValue; height?: number }) {
  const { styles } = useTheme();
  return <View style={[styles.skeleton, { width, height }]} />;
}

/**
 * The three non-content states every screen needs, rendered one way:
 * `loading` (skeleton cards, announced as busy), `empty` and `error` (with an
 * optional action — Retry for errors).
 */
export function StateView(
  props:
    | { kind: "loading"; label: string; cards?: number }
    | { kind: "empty" | "error"; title: string; body?: string; emoji?: string; action?: string; onAction?: () => void },
) {
  const { colors, styles } = useTheme();
  if (props.kind === "loading") {
    return (
      <View
        style={{ padding: spacing.md, gap: spacing.md }}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={props.label}
        accessibilityState={{ busy: true }}
      >
        {Array.from({ length: props.cards ?? 3 }, (_, i) => (
          <View key={i} style={[styles.card, { gap: spacing.sm }]}>
            <Skeleton width="40%" height={12} />
            <Skeleton width="70%" height={22} />
            <Skeleton height={44} />
          </View>
        ))}
      </View>
    );
  }
  const { kind, title, body, emoji, action, onAction } = props;
  return (
    <View style={[styles.card, { margin: spacing.md, alignItems: "center", gap: spacing.sm }]}>
      {emoji ? <Text style={{ fontSize: 48 }} importantForAccessibility="no" accessibilityElementsHidden>{emoji}</Text> : null}
      <Text
        style={[styles.subtitle, { textAlign: "center" }]}
        accessibilityRole={kind === "error" ? "alert" : "header"}
        accessibilityLiveRegion={kind === "error" ? "polite" : undefined}
      >
        {title}
      </Text>
      {body ? <Text style={[styles.body, { textAlign: "center", color: colors.textMuted }]}>{body}</Text> : null}
      {action && onAction ? (
        <Pressable style={[styles.btnPrimary, { alignSelf: "stretch" }]} accessibilityRole="button" onPress={onAction}>
          <Text style={styles.btnPrimaryText}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
