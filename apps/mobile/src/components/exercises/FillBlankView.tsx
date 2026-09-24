import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import type { FillBlankExercise } from "@aral/core";
import { playAudio } from "@/lib/audio";
import { spacing, useTheme } from "@/theme";
import { AudioButton } from "../AudioButton";
import { OptionChip } from "../OptionChip";
import { TagalogText } from "../TagalogText";

export function FillBlankView({
  exercise,
  onAnswerChange,
  disabled,
}: {
  exercise: FillBlankExercise;
  onAnswerChange: (answer: string | null) => void;
  disabled: boolean;
}) {
  const { colors, styles } = useTheme();
  const [value, setValue] = useState("");
  const [before, after] = exercise.sentence.split("___");

  const update = (v: string) => {
    setValue(v);
    onAnswerChange(v.trim() ? v : null);
  };

  return (
    <View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: spacing.sm, flexWrap: "wrap" }}>
        {exercise.audio && <AudioButton onPress={() => void playAudio(exercise.audio)} />}
        <TagalogText
          style={[styles.prompt, { marginBottom: 0, flexShrink: 1 }]}
          accessibilityRole="header"
          accessibilityLabel={`${before ?? ""} ${value || "blank"} ${after ?? ""}`}
        >
          {before}
          <Text style={{ color: colors.accentText, textDecorationLine: "underline" }}>{value || " ____ "}</Text>
          {after}
        </TagalogText>
      </View>
      {exercise.translation && <Text style={[styles.muted, { marginTop: spacing.sm }]}>“{exercise.translation}”</Text>}
      {exercise.hint && <Text style={[styles.muted, { marginTop: spacing.xs }]}>{exercise.hint}</Text>}

      {exercise.options ? (
        <View style={[styles.chipRow, { marginTop: spacing.md }]}>
          {exercise.options.map((opt) => (
            <OptionChip key={opt} label={opt} tagalog selected={value === opt} disabled={disabled} onPress={() => update(opt)} />
          ))}
        </View>
      ) : (
        <TextInput
          style={[styles.input, { marginTop: spacing.md }]}
          value={value}
          editable={!disabled}
          accessibilityLabel="The missing word"
          placeholder="Type the missing word"
          placeholderTextColor={colors.textMuted}
          autoCapitalize="none"
          autoCorrect={false}
          returnKeyType="done"
          onChangeText={update}
        />
      )}
    </View>
  );
}
