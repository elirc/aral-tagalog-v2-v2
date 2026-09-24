import type { ReactNode } from "react";
import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { spacing, useTheme } from "@/theme";

/**
 * Screen header with a Back button that also works on a cold deep link
 * (`aral://stats` has no history: `router.back()` did nothing — M-17).
 */
export function BackHeader({ title, right }: { title: string; right?: ReactNode }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors, styles } = useTheme();
  const back = () => (router.canGoBack() ? router.back() : router.dismissTo("/"));
  return (
    <View
      style={{
        flexDirection: "row",
        alignItems: "center",
        flexWrap: "wrap",
        paddingTop: insets.top + spacing.xs,
        paddingBottom: spacing.xs,
        paddingLeft: insets.left + spacing.xs,
        paddingRight: insets.right + spacing.md,
        backgroundColor: colors.bg,
        borderBottomWidth: 2,
        borderBottomColor: colors.border,
        gap: spacing.sm,
      }}
    >
      <Pressable onPress={back} accessibilityRole="button" accessibilityLabel="Back" hitSlop={4} style={[styles.iconButton, { paddingHorizontal: spacing.sm }]}>
        <Text style={{ fontSize: 22, color: colors.text }} importantForAccessibility="no">‹</Text>
      </Pressable>
      <Text style={[styles.subtitle, { flexShrink: 1 }]} accessibilityRole="header">{title}</Text>
      <View style={{ flex: 1 }} />
      {right}
    </View>
  );
}
