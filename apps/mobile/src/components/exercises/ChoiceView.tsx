import { useMemo, useState } from "react";
import { Text, View } from "react-native";
import type { ChoiceExercise } from "@aral/core";
import { playAudio } from "@/lib/audio";
import { shuffled } from "@/lib/shuffle";
import { spacing, useTheme } from "@/theme";
import { AudioButton } from "../AudioButton";
import { OptionChip } from "../OptionChip";

/**
 * Multiple choice. `ChoiceExercise` carries no direction flag, so its text is
 * not language-marked — guessing from the script would mislabel English.
 */
export function ChoiceView({
  exercise,
  onAnswerChange,
  disabled,
  seed = 0,
}: {
  exercise: ChoiceExercise;
  onAnswerChange: (answer: string | null) => void;
  disabled: boolean;
  /** the attempt number: a re-queued miss is shown in a new order (M-15) */
  seed?: number;
}) {
  const { styles } = useTheme();
  const [selected, setSelected] = useState<string | null>(null);
  const options = useMemo(
    () => shuffled([exercise.answer, ...exercise.distractors], `${exercise.id}:${seed}`),
    [exercise, seed],
  );

  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.sm }}>
        {exercise.audio && <AudioButton onPress={() => void playAudio(exercise.audio)} />}
        <Text style={[styles.prompt, { flex: 1, marginBottom: 0 }]} accessibilityRole="header">{exercise.prompt}</Text>
      </View>
      {exercise.hint && <Text style={[styles.muted, { marginBottom: spacing.sm }]}>{exercise.hint}</Text>}
      <View style={{ gap: spacing.sm }}>
        {options.map((opt) => (
          <OptionChip
            key={opt}
            label={opt}
            selected={selected === opt}
            disabled={disabled}
            onPress={() => {
              setSelected(opt);
              onAnswerChange(opt);
            }}
          />
        ))}
      </View>
    </View>
  );
}
