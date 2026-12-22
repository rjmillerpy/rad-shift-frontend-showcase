"use client";

import React, { useEffect, useRef, useState } from "react";

type Props = {
  initialGoal?: string;
  onGoalSet: (goal: string) => void;
  onSkip: () => void;
};

export default function SessionGoalPrompt({
  initialGoal = "",
  onGoalSet,
  onSkip,
}: Props) {
  const [value, setValue] = useState(initialGoal);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => {
    input.current?.focus();
  }, []);

  return (
    <form
      id="bubble-goal-form"
      data-testid="goal-prompt"
      className="bubble-goal-form"
      onSubmit={(event) => {
        event.preventDefault();
        const goal = value.trim();
        if (goal) onGoalSet(goal);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          onSkip();
        }
      }}
    >
      <label htmlFor="bubble-goal-input">What are you looking for?</label>
      <div className="bubble-goal-fields">
        <input
          ref={input}
          id="bubble-goal-input"
          type="text"
          data-testid="goal-input"
          placeholder="Find new music"
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
        <button type="submit" className="bubble-set" disabled={!value.trim()}>
          Set
        </button>
        <button type="button" data-testid="idk-button" onClick={onSkip}>
          Not now
        </button>
      </div>
    </form>
  );
}
