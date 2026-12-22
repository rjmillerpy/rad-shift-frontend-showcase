"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./titlePrompt.module.css";

type Props = {
  onSubmit: (title: string) => void;
};

export default function TitlePrompt({ onSubmit }: Props) {
  const [titleInput, setTitleInput] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Avoid opening the software keyboard automatically on touch devices.
    if (window.matchMedia?.("(pointer: coarse)")?.matches) return;
    inputRef.current?.focus({ preventScroll: true });
  }, []);

  return (
    <div className={styles.stage}>
      <form
        className={styles.cover}
        data-testid="title-prompt"
        onSubmit={(event) => {
          event.preventDefault();
          onSubmit(titleInput.trim());
        }}
      >
        <div className={styles.frontispiece}>
          <div className={styles.ornament} aria-hidden="true">
            <span>✦</span>
          </div>

          <h1>Chronicle</h1>

          <p className={styles.description}>
            Chronicle turns posts from your feed into a story, one chapter at a time.
          </p>

          <div className={styles.rule} aria-hidden="true" />

          <label className={styles.label} htmlFor="chronicle-title">
            Name your story <span>(optional)</span>
          </label>

          <input
            ref={inputRef}
            id="chronicle-title"
            type="text"
            data-testid="title-input"
            value={titleInput}
            onChange={(event) => setTitleInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
              event.preventDefault();
              event.currentTarget.form?.requestSubmit();
            }}
            placeholder="The tale of..."
            aria-label="The tale of..."
            autoComplete="off"
          />

          <button type="submit" data-testid="title-submit">
            Begin Reading
          </button>

          <div className={styles.endmark} aria-hidden="true">◆</div>
        </div>
      </form>
    </div>
  );
}
