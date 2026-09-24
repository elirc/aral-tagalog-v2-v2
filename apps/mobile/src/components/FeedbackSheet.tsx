import { useEffect, useRef } from "react";
import { Animated, Platform, Pressable, Text, View } from "react-native";
import { announce, useFocusOnMount, useReducedMotion } from "@/lib/a11y";
import { spacing, useTheme } from "@/theme";
import { TagalogText } from "./TagalogText";

export interface ComboInfo {
  /** consecutive correct answers, this one included */
  combo: number;
  /** XP this answer added through the combo bonus (0 in practice or once capped) */
  gained: number;
}

/**
 * The answer result, pinned to the bottom of the lesson (outside its scroll
 * view) so Continue is always reachable, including with the keyboard up.
 * Announced to screen readers on arrival, with focus moved onto it.
 */
export function FeedbackSheet({
  correct,
  correctAnswer,
  answerIsTagalog,
  combo,
  onContinue,
}: {
  correct: boolean;
  correctAnswer: string;
  /** mark the canonical answer's language only when the exercise type says which it is */
  answerIsTagalog: boolean | null;
  combo: ComboInfo | null;
  onContinue: () => void;
}) {
  const { colors, styles } = useTheme();
  const reduceMotion = useReducedMotion();
  const slide = useRef(new Animated.Value(reduceMotion ? 0 : 200)).current;
  // iOS: VoiceOver focus moves onto the result (the Check button it was on is
  // gone) and reads it. Android: TalkBack focus moves unreliably, so announce.
  const focusRef = useFocusOnMount<View>(Platform.OS === "ios");

  const comboText = combo ? `${combo.combo} in a row${combo.gained > 0 ? `, plus ${combo.gained} XP` : ""}` : "";
  useEffect(() => {
    if (Platform.OS !== "ios") announce(correct
      ? `Correct.${comboText ? ` ${comboText}.` : ""}`
      : `Not quite.${correctAnswer ? ` Correct answer: ${correctAnswer}` : ""}`);
    if (reduceMotion) { slide.setValue(0); return; }
    const animation = Animated.timing(slide, { toValue: 0, duration: 180, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
    // announce once per mount: the sheet is remounted for every answer
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const AnswerText = answerIsTagalog ? TagalogText : Text;
  return (
    <Animated.View
      style={[styles.sheet, { backgroundColor: correct ? colors.correctBg : colors.wrongBg, transform: [{ translateY: slide }] }]}
    >
      <View ref={focusRef} accessible style={{ gap: spacing.xs }}>
        <Text style={[styles.subtitle, { fontSize: 20 }]}>{correct ? "✓ Nice!" : "✕ Not quite."}</Text>
        {!correct && correctAnswer ? (
          <Text style={styles.body}>
            Correct answer: <AnswerText style={{ fontWeight: "700" }}>{correctAnswer}</AnswerText>
          </Text>
        ) : null}
        {correct && combo ? (
          <View style={[styles.statChip, { alignSelf: "flex-start", backgroundColor: colors.warningSoft }]}>
            <Text style={[styles.statChipText, { color: colors.warningText }]}>
              🔥 ×{combo.combo} in a row{combo.gained > 0 ? ` · +${combo.gained} XP` : ""}
            </Text>
          </View>
        ) : null}
      </View>
      <Pressable style={styles.btnPrimary} accessibilityRole="button" accessibilityLabel="Continue" onPress={onContinue}>
        <Text style={styles.btnPrimaryText}>Continue</Text>
      </Pressable>
    </Animated.View>
  );
}
