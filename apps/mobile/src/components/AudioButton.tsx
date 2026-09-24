import { Pressable, Text } from "react-native";
import { hit, radii, spacing, useTheme } from "@/theme";

export function AudioButton({ onPress, large, label = "Play audio" }: { onPress: () => void; large?: boolean; label?: string }) {
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={4}
      style={({ pressed }) => ({
        backgroundColor: colors.accentFill,
        borderRadius: radii.md,
        minWidth: hit,
        minHeight: hit,
        alignItems: "center",
        justifyContent: "center",
        paddingHorizontal: large ? spacing.lg : spacing.sm,
        alignSelf: "flex-start",
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Text style={{ fontSize: large ? 24 : 18, color: colors.onFill, fontWeight: "700" }} importantForAccessibility="no">
        🔊{large ? " Play" : ""}
      </Text>
    </Pressable>
  );
}
