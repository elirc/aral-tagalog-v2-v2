import { useState } from "react";
import { Text, View } from "react-native";
import type { ListenExercise, TranslateTapsExercise } from "@aral/core";
import { playAudio } from "@/lib/audio";
import { spacing, useTheme } from "@/theme";
import { AudioButton } from "../AudioButton";
import { OptionChip } from "../OptionChip";
import { TagalogText } from "../TagalogText";

export function TapsView({
  exercise,
  onAnswerChange,
  disabled,
}: {
  exercise: TranslateTapsExercise | ListenExercise;
  onAnswerChange: (answer: string[] | null) => void;
  disabled: boolean;
}) {
  const { colors, styles } = useTheme();
  const [picked, setPicked] = useState<number[]>([]);

  const update = (next: number[]) => {
    setPicked(next);
    onAnswerChange(next.length > 0 ? next.map((i) => exercise.wordBank[i]!) : null);
  };

  const isListen = exercise.type === "listen";
  // Tagalog is the prompt when translating into English, otherwise the words to build with
  const promptIsTagalog = !isListen && exercise.direction === "target_to_base";
  const bankIsTagalog = isListen || exercise.direction === "base_to_target";
  const PromptText = promptIsTagalog ? TagalogText : Text;

  return (
    <View>
      {isListen ? (
        <>
          <Text style={styles.prompt} accessibilityRole="header">Tap what you hear</Text>
          <AudioButton large label="Play the sentence" onPress={() => void playAudio(exercise.audio)} />
        </>
      ) : (
        <>
          <Text style={[styles.muted, { marginBottom: spacing.xs }]}>
            {exercise.direction === "target_to_base" ? "Translate to English" : "Translate to Tagalog"}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm }}>
            {exercise.audio && <AudioButton onPress={() => void playAudio(exercise.audio)} />}
            <PromptText style={[styles.prompt, { flex: 1, marginBottom: 0 }]} accessibilityRole="header">{exercise.prompt}</PromptText>
          </View>
        </>
      )}
      {exercise.hint && <Text style={[styles.muted, { marginTop: spacing.sm }]}>{exercise.hint}</Text>}

      <View
        accessibilityLabel={picked.length ? undefined : "Your answer is empty"}
        style={[
          styles.chipRow,
          { minHeight: 60, borderBottomWidth: 2, borderBottomColor: colors.border, paddingBottom: spacing.sm, marginVertical: spacing.md },
        ]}
      >
        {picked.map((wordIdx, pos) => (
          <OptionChip
            key={`${wordIdx}-${pos}`}
            label={exercise.wordBank[wordIdx]!}
            tagalog={bankIsTagalog}
            accessibilityHint="Removes this word from your answer"
            disabled={disabled}
            onPress={() => update(picked.filter((_, p) => p !== pos))}
          />
        ))}
      </View>

      <View style={styles.chipRow}>
        {exercise.wordBank.map((word, i) => (
          <OptionChip
            key={i}
            label={word}
            tagalog={bankIsTagalog}
            used={picked.includes(i)}
            disabled={disabled}
            onPress={() => update([...picked, i])}
          />
        ))}
      </View>
    </View>
  );
}
