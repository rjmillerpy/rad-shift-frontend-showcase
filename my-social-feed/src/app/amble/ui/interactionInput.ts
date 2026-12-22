"use client";

import { useEffect, useState } from "react";

const promptKeys = new WeakSet<KeyboardEvent>();

export function useTouchOnly(): boolean {
  const [touchOnly, setTouchOnly] = useState(false);

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;

    const pointer = window.matchMedia("(pointer: coarse)");
    let keyboardSeen = false;

    const updatePointer = () => {
      setTouchOnly(pointer.matches && !keyboardSeen);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (promptKeys.has(event)) return;

      keyboardSeen = true;
      setTouchOnly(false);
      window.removeEventListener("keydown", onKeyDown, true);
    };

    updatePointer();
    pointer.addEventListener?.("change", updatePointer);
    window.addEventListener("keydown", onKeyDown, true);

    return () => {
      pointer.removeEventListener?.("change", updatePointer);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, []);

  return touchOnly;
}

export function isPromptKey(event: KeyboardEvent): boolean {
  return promptKeys.has(event);
}

function interactionKey(type: "keydown" | "keyup"): KeyboardEvent {
  const event = new KeyboardEvent(type, {
    key: "e",
    code: "KeyE",
    bubbles: true,
    cancelable: true,
    view: window,
  });

  // Phaser also reads the legacy numeric keyboard fields.
  Object.defineProperties(event, {
    keyCode: { value: 69 },
    which: { value: 69 },
  });

  promptKeys.add(event);
  return event;
}

export function activatePrompt(): void {
  const canvas = document.querySelector<HTMLCanvasElement>(
    '[data-testid="amble-canvas-host"] canvas',
  );

  if (!canvas) return;

  canvas.focus({ preventScroll: true });
  canvas.dispatchEvent(interactionKey("keydown"));

  // Allow the scene to consume the press during its next update.
  window.requestAnimationFrame(() => {
    window.requestAnimationFrame(() => {
      const target = canvas.isConnected ? canvas : window;
      target.dispatchEvent(interactionKey("keyup"));
    });
  });
}
