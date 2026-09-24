import { useEffect, useRef } from "react";
import { Animated, View } from "react-native";
import { useReducedMotion } from "@/lib/a11y";
import { radii, useTheme } from "@/theme";

/**
 * A determinate progress bar that screen readers announce with its value.
 * The fill animates with a native-driver scaleX (no layout pass per frame)
 * and jump-cuts when the OS asks for reduced motion.
 */
export function ProgressBar({
  fraction,
  label,
  color,
  height = 14,
}: {
  fraction: number;
  label: string;
  color?: string;
  height?: number;
}) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const clamped = Math.max(0, Math.min(1, Number.isFinite(fraction) ? fraction : 0));
  const scale = useRef(new Animated.Value(clamped)).current;

  useEffect(() => {
    if (reduceMotion) {
      scale.setValue(clamped);
      return;
    }
    const animation = Animated.timing(scale, { toValue: clamped, duration: 250, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [clamped, reduceMotion, scale]);

  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(clamped * 100) }}
      style={{ flex: 1, height, backgroundColor: colors.border, borderRadius: radii.pill, overflow: "hidden" }}
    >
      <Animated.View
        style={{
          height: "100%",
          width: "100%",
          backgroundColor: color ?? colors.primary,
          borderRadius: radii.pill,
          transformOrigin: "left",
          transform: [{ scaleX: scale }],
        }}
      />
    </View>
  );
}
