"use client";
import { useEffect, useState } from "react";

export const WELCOME_STORAGE_KEY = "radshift.amble.welcome.v1";

export default function Welcome() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    try {
      setVisible(window.localStorage.getItem(WELCOME_STORAGE_KEY) !== "dismissed");
    } catch {
      setVisible(true);
    }
  }, []);

  function dismiss() {
    setVisible(false);
    try {
      window.localStorage.setItem(WELCOME_STORAGE_KEY, "dismissed");
    } catch {
      // Storage may be unavailable. The panel still closes for this visit.
    }

    document.querySelector<HTMLCanvasElement>(
      '[data-testid="amble-canvas-host"] canvas',
    )?.focus({ preventScroll: true });
  }

  if (!visible) return null;

  return (
    <aside
      className="amble-welcome"
      aria-label="Welcome to Amble"
      data-testid="amble-welcome"
    >
      <p>
        <strong>Welcome to Amble.</strong>{" "}
        Walk with the arrow keys or WASD. Press E near people and places to
        discover posts and RadShift&apos;s feeds.
      </p>
      <button type="button" onClick={dismiss} aria-label="Dismiss welcome">
        Got it
      </button>
    </aside>
  );
}
