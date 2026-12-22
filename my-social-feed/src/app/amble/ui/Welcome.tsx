"use client";
import React, { useEffect, useState } from "react";
import styles from "./InteractionPrompt.module.css";

export const WELCOME_STORAGE_KEY = "radshift.amble.welcome.v1";
export const INTERACTION_HINT_STORAGE_KEY = "amble.hint.interact.v1";

const DISMISSAL_KEYS = [
  WELCOME_STORAGE_KEY,
  INTERACTION_HINT_STORAGE_KEY,
];

type Props = {
  touchOnly?: boolean;
  hidden?: boolean;
  presentation?: "welcome" | "hud";
};

export default function Welcome({
  touchOnly = false,
  hidden = false,
  presentation = "welcome",
}: Props) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const dismissed = DISMISSAL_KEYS.some((key) => {
      try {
        return window.localStorage.getItem(key) === "dismissed";
      } catch {
        return false;
      }
    });

    setVisible(!dismissed);
  }, []);

  function dismiss() {
    setVisible(false);

    for (const key of DISMISSAL_KEYS) {
      try {
        window.localStorage.setItem(key, "dismissed");
      } catch {
        // The hint still closes for this visit if storage is unavailable.
      }
    }

    document.querySelector<HTMLCanvasElement>(
      '[data-testid="amble-canvas-host"] canvas',
    )?.focus({ preventScroll: true });
  }

  if (!visible || hidden) return null;

  const inHud = presentation === "hud";

  return (
    <aside
      className={styles.firstHint}
      aria-label={inHud ? "How to find posts" : "Welcome to Amble"}
      data-testid={inHud ? "amble-interaction-tip" : "amble-welcome"}
    >
      <p data-testid={inHud && !touchOnly ? "amble-welcome" : undefined}>
        {touchOnly
          ? "go up to people or signs and tap the prompt to read posts."
          : "arrows or wasd to walk. go up to people or signs and hit e to read posts."}
      </p>
      <button
        type="button"
        className={styles.dismissHint}
        aria-label={inHud ? "Dismiss interaction hint" : "Dismiss welcome"}
        onClick={dismiss}
      >
        got it
      </button>
    </aside>
  );
}
