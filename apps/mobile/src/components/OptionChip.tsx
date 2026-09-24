import { Pressable, Text, type StyleProp, type ViewStyle } from "react-native";
import { useTheme } from "@/theme";

/**
 * One answer option (Choice, Taps, Arrange, Fill-blank, Dialogue): a ≥44 pt
 * button that announces itself as a button and its selected/disabled state
 * instead of relying on colour alone. `tagalog` marks the label's language.
 */
export function OptionChip({
  label,
  onPress,
  selected = false,
  disabled = false,
  used = false,
  tagalog = false,
  accessibilityLabel,
  accessibilityHint,
  style,
}: {
  label: string;
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
  /** placed in the answer already: kept in place (no layout jump) but dimmed */
  used?: boolean;
  tagalog?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { styles } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityLanguage={tagalog && !accessibilityLabel ? "fil-PH" : undefined}
      accessibilityState={{ selected, disabled: disabled || used }}
      hitSlop={4}
      disabled={disabled || used}
      onPress={onPress}
      style={({ pressed }) => [styles.optionBtn, selected && styles.optionSelected, used && { opacity: 0.3 }, pressed && { opacity: 0.8 }, style]}
    >
      <Text style={styles.optionText} accessibilityLanguage={tagalog ? "fil-PH" : undefined}>{label}</Text>
    </Pressable>
  );
}
