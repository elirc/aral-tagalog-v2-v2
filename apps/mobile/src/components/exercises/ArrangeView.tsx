import { useState } from "react";
import { Text, View } from "react-native";
import type { ArrangeExercise } from "@aral/core";
import { spacing, useTheme } from "@/theme";
import { OptionChip } from "../OptionChip";

/**
 * Word-order drill. Same tap-to-build interaction as TapsView, but the tokens
 * are exactly the answer's words with no distractors — the exercise *is* the
 * ordering, so the prompt shows the English meaning and the tokens are Tagalog.
 */
export function ArrangeView({
  exercise,
  onAnswerChange,
  disabled,
}: {
  exercise: ArrangeExercise;
  onAnswerChange: (answer: string[] | null) => void;
  disabled: boolean;
}) {
  const { colors, styles } = useTheme();
  const [picked, setPicked] = useState<number[]>([]);

  const update = (next: number[]) => {
    setPicked(next);
    onAnswerChange(next.length > 0 ? next.map((i) => exercise.tokens[i]!) : null);
  };

  return (
    <View>
      <Text style={[styles.muted, { marginBottom: spacing.xs }]}>Put the words in order</Text>
      <Text style={styles.prompt} accessibilityRole="header">{exercise.prompt}</Text>
      {exercise.hint && <Text style={[styles.muted, { marginTop: spacing.sm }]}>{exercise.hint}</Text>}

      <View
        accessibilityLabel={picked.length ? undefined : "Your answer is empty"}
        style={[
          styles.chipRow,
          { minHeight: 60, borderBottomWidth: 2, borderBottomColor: colors.border, paddingBottom: spacing.sm, marginVertical: spacing.md },
        ]}
      >
        {picked.map((tokenIdx, pos) => (
          <OptionChip
            key={`${tokenIdx}-${pos}`}
            label={exercise.tokens[tokenIdx]!}
            tagalog
            accessibilityHint="Removes this word from your answer"
            disabled={disabled}
            onPress={() => update(picked.filter((_, p) => p !== pos))}
          />
        ))}
      </View>

      <View style={styles.chipRow}>
        {exercise.tokens.map((token, i) => (
          <OptionChip key={i} label={token} tagalog used={picked.includes(i)} disabled={disabled} onPress={() => update([...picked, i])} />
        ))}
      </View>
    </View>
  );
}
