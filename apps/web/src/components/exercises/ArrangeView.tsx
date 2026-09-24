"use client";

import { useRef, useState } from "react";
import type { ArrangeExercise } from "@aral/core";

/**
 * Word-order drill. Same tap-to-build interaction as TapsView, but the tokens
 * are exactly the answer's words with no distractors — the whole exercise is
 * the ordering, so the prompt is the English meaning rather than a sentence
 * to translate. The tokens are Tagalog, hence `lang="fil"` on every chip.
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
  // picked = indices into tokens, in tap order (indices allow duplicate words)
  const [picked, setPicked] = useState<number[]>([]);
  const bankRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const update = (next: number[]) => {
    setPicked(next);
    onAnswerChange(next.length > 0 ? next.map((i) => exercise.tokens[i]!) : null);
  };
  // the removed strip chip unmounts: focus the bank chip the word returns to
  const remove = (pos: number) => {
    const tokenIdx = picked[pos]!;
    update(picked.filter((_, p) => p !== pos));
    bankRefs.current[tokenIdx]?.focus();
  };

  return (
    <div>
      <p className="exercise-kicker">Put the words in order</p>
      <p className="exercise-prompt">{exercise.prompt}</p>
      {exercise.hint && <p className="exercise-hint">{exercise.hint}</p>}

      <div className="answer-strip">
        {picked.map((tokenIdx, pos) => (
          <button
            key={`${tokenIdx}-${pos}`}
            className="word-chip"
            lang="fil"
            disabled={disabled}
            aria-label={`remove ${exercise.tokens[tokenIdx]}`}
            onClick={() => remove(pos)}
          >
            {exercise.tokens[tokenIdx]}
          </button>
        ))}
      </div>

      <div className="word-bank">
        {exercise.tokens.map((token, i) => {
          const used = picked.includes(i);
          return (
            <button
              key={i}
              ref={(el) => { bankRefs.current[i] = el; }}
              className={`word-chip ${used ? "used" : ""}`}
              lang="fil"
              aria-pressed={used}
              // aria-disabled keeps focus on the chip after it is used
              aria-disabled={used || undefined}
              disabled={disabled}
              onClick={() => { if (!used) update([...picked, i]); }}
            >
              {token}
            </button>
          );
        })}
      </div>
    </div>
  );
}
