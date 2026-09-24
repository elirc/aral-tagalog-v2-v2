"use client";

import { useRef, useState } from "react";
import type { ListenExercise, TranslateTapsExercise } from "@aral/core";
import { playAudio } from "@/lib/audio";

/** Tap-the-words builder, used by both translate_taps and listen exercises. */
export function TapsView({
  exercise,
  onAnswerChange,
  disabled,
}: {
  exercise: TranslateTapsExercise | ListenExercise;
  onAnswerChange: (answer: string[] | null) => void;
  disabled: boolean;
}) {
  // picked = indices into wordBank, in tap order (indices allow duplicate words)
  const [picked, setPicked] = useState<number[]>([]);
  const [audioFailed, setAudioFailed] = useState(false);
  const bankRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const update = (next: number[]) => {
    setPicked(next);
    onAnswerChange(next.length > 0 ? next.map((i) => exercise.wordBank[i]!) : null);
  };
  // Removing a word unmounts its strip chip; hand focus to the bank chip it
  // returns to so a keyboard user never falls back to <body>.
  const remove = (pos: number) => {
    const wordIdx = picked[pos]!;
    update(picked.filter((_, p) => p !== pos));
    bankRefs.current[wordIdx]?.focus();
  };

  const isListen = exercise.type === "listen";
  // Screen readers switch voice on `lang`; "fil" matches the phrasebook and the fil-PH speech fallback.
  const promptIsTagalog = !isListen && exercise.direction === "target_to_base";
  const chipsAreTagalog = isListen || exercise.direction === "base_to_target";
  const chipLang = chipsAreTagalog ? "fil" : undefined;

  return (
    <div>
      {isListen ? (
        <>
          <p className="exercise-prompt">Tap what you hear</p>
          <button
            className="audio-btn"
            onClick={() => void playAudio(exercise.audio).then((ok) => setAudioFailed(!ok))}
          >
            <span aria-hidden>🔊</span> Play
          </button>
          {audioFailed && (
            // a listen exercise without audio is unanswerable (and would cost
            // hearts on every forced guess) — fall back to showing the sentence
            <p className="exercise-hint" role="status">
              🔇 Audio unavailable — tap the words for: <strong lang="fil">{exercise.answer}</strong>
            </p>
          )}
        </>
      ) : (
        <>
          <p className="exercise-kicker">
            {exercise.direction === "target_to_base" ? "Translate to English" : "Translate to Tagalog"}
          </p>
          <p className="exercise-prompt">
            {exercise.audio && (
              <button className="audio-btn inline" onClick={() => playAudio(exercise.audio)} aria-label="play audio">
                🔊
              </button>
            )}
            <span lang={promptIsTagalog ? "fil" : undefined}>{exercise.prompt}</span>
          </p>
        </>
      )}
      {exercise.hint && <p className="exercise-hint">{exercise.hint}</p>}

      <div className="answer-strip">
        {picked.map((wordIdx, pos) => (
          <button
            key={`${wordIdx}-${pos}`}
            className="word-chip"
            lang={chipLang}
            disabled={disabled}
            aria-label={`remove ${exercise.wordBank[wordIdx]}`}
            onClick={() => remove(pos)}
          >
            {exercise.wordBank[wordIdx]}
          </button>
        ))}
      </div>

      <div className="word-bank">
        {exercise.wordBank.map((word, i) => {
          const used = picked.includes(i);
          return (
            <button
              key={i}
              ref={(el) => { bankRefs.current[i] = el; }}
              className={`word-chip ${used ? "used" : ""}`}
              lang={chipLang}
              aria-pressed={used}
              // aria-disabled, not disabled: a disabled button drops keyboard
              // focus to <body> the moment it is activated
              aria-disabled={used || undefined}
              disabled={disabled}
              onClick={() => { if (!used) update([...picked, i]); }}
            >
              {word}
            </button>
          );
        })}
      </div>
    </div>
  );
}
