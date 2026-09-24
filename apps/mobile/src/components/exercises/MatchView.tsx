import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Pressable, Text, View } from "react-native";
import { gradePair, type MatchPairsExercise } from "@aral/core";
import { announce, useReducedMotion } from "@/lib/a11y";
import { shuffled } from "@/lib/shuffle";
import { spacing, useTheme } from "@/theme";

type TileState = "idle" | "selected" | "matched" | "wrong";

/** How long the final pair shows as matched before the exercise advances. */
const LAST_PAIR_MS = 350;
const WRONG_MS = 400;

function Tile({
  label,
  state,
  tagalog,
  disabled,
  onPress,
  reduceMotion,
}: {
  label: string;
  state: TileState;
  tagalog: boolean;
  disabled: boolean;
  onPress: () => void;
  reduceMotion: boolean;
}) {
  const { colors, styles } = useTheme();
  const shake = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (state !== "wrong" || reduceMotion) return;
    const step = (to: number) => Animated.timing(shake, { toValue: to, duration: 40, useNativeDriver: true });
    const run = Animated.sequence([step(6), step(-6), step(6), step(-6), step(6), step(0)]);
    run.start();
    return () => run.stop();
  }, [state, reduceMotion, shake]);

  // state is never colour alone: a glyph and a border change carry it too
  const glyph = state === "matched" ? "✓ " : state === "wrong" ? "✕ " : "";
  const stateStyle =
    state === "matched" ? { borderColor: colors.primary, backgroundColor: colors.correctBg } :
    state === "wrong" ? { borderColor: colors.danger, backgroundColor: colors.wrongBg } :
    state === "selected" ? styles.optionSelected : null;
  const spoken = state === "matched" ? "matched" : state === "wrong" ? "not a match" : undefined;

  return (
    <Animated.View style={{ transform: [{ translateX: shake }] }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={spoken ? `${label}, ${spoken}` : label}
        accessibilityLanguage={tagalog ? "fil-PH" : undefined}
        accessibilityState={{ selected: state === "selected", disabled: disabled || state === "matched" }}
        hitSlop={4}
        disabled={disabled || state === "matched"}
        onPress={onPress}
        style={[styles.optionBtn, stateStyle, state === "matched" && { opacity: 0.75 }]}
      >
        <Text style={styles.optionText} accessibilityLanguage={tagalog ? "fil-PH" : undefined}>
          {glyph}{label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

/** Left column: target language (Tagalog); right column: English (validator: left = target). */
export function MatchView({
  exercise,
  onComplete,
  seed = 0,
}: {
  exercise: MatchPairsExercise;
  onComplete: (mistakes: number) => void;
  /** the attempt number: a retry is laid out afresh (M-15) */
  seed?: number;
}) {
  const { styles } = useTheme();
  const reduceMotion = useReducedMotion();
  const lefts = useMemo(() => shuffled(exercise.pairs.map((p) => p.left), `${exercise.id}:L:${seed}`), [exercise, seed]);
  const rights = useMemo(() => shuffled(exercise.pairs.map((p) => p.right), `${exercise.id}:R:${seed}`), [exercise, seed]);
  const [selectedLeft, setSelectedLeft] = useState<string | null>(null);
  const [matched, setMatched] = useState<Set<string>>(new Set());
  const [wrong, setWrong] = useState<string | null>(null);
  const mistakes = useRef(0);
  const completed = useRef(false);
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

  useEffect(() => () => { for (const timer of timers.current) clearTimeout(timer); }, []);
  const later = (fn: () => void, ms: number) => {
    const timer = setTimeout(() => { timers.current.delete(timer); fn(); }, ms);
    timers.current.add(timer);
  };

  const tryMatch = (right: string) => {
    if (!selectedLeft || completed.current) return;
    if (gradePair(exercise, selectedLeft, right)) {
      const next = new Set(matched).add(selectedLeft).add(`r:${right}`);
      setMatched(next);
      setSelectedLeft(null);
      if (next.size === exercise.pairs.length * 2) {
        completed.current = true; // guards a double call from a fast second tap
        announce("All pairs matched");
        later(() => onComplete(mistakes.current), LAST_PAIR_MS);
      } else {
        announce("Matched");
      }
    } else {
      mistakes.current += 1;
      setWrong(right);
      announce("Not a match");
      later(() => setWrong((current) => (current === right ? null : current)), WRONG_MS);
      setSelectedLeft(null);
    }
  };

  const done = completed.current;
  return (
    <View>
      <Text style={styles.prompt} accessibilityRole="header">Match the pairs</Text>
      {exercise.hint && <Text style={[styles.muted, { marginBottom: spacing.sm }]}>{exercise.hint}</Text>}
      <View style={{ flexDirection: "row", gap: spacing.sm }}>
        <View style={{ flex: 1, gap: spacing.sm }}>
          {lefts.map((left) => (
            <Tile
              key={left}
              label={left}
              tagalog
              reduceMotion={reduceMotion}
              disabled={done}
              state={matched.has(left) ? "matched" : selectedLeft === left ? "selected" : "idle"}
              onPress={() => setSelectedLeft(left === selectedLeft ? null : left)}
            />
          ))}
        </View>
        <View style={{ flex: 1, gap: spacing.sm }}>
          {rights.map((right) => (
            <Tile
              key={right}
              label={right}
              tagalog={false}
              reduceMotion={reduceMotion}
              disabled={done || !selectedLeft}
              state={matched.has(`r:${right}`) ? "matched" : wrong === right ? "wrong" : "idle"}
              onPress={() => tryMatch(right)}
            />
          ))}
        </View>
      </View>
    </View>
  );
}
