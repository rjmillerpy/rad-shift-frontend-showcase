"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { isCloseRequest } from "@/lib/ambleEmbed";
import type { FeedModeInfo } from "@/lib/feedModes";
import { DIALOGUE_CLOSE_EVENT, DIALOGUE_OPEN_EVENT, MODE_OPEN_EVENT } from "../data/constants";
import { modeByKey } from "../systems/venues";

const BAR_BG = "rgba(20, 20, 22, 0.96)";
const BAR_TEXT = "#f4efe4";
const ACCENT = "#f9c74f";

const linkStyle: React.CSSProperties = { color: ACCENT, fontSize: 12, marginLeft: "auto" };
const closeStyle: React.CSSProperties = {
  marginLeft: 12, padding: "4px 10px", background: "transparent", color: BAR_TEXT,
  border: `1px solid ${ACCENT}`, borderRadius: 6, cursor: "pointer", fontSize: 12, fontFamily: "inherit",
};

/**
 * A feed mode opened from a venue in the town (product roadmap Phase 5). It
 * frames the mode's own page, the same one its tab shows, so nothing is built
 * twice, and so the keys the reader presses in it never reach the game. The
 * avatar stays still until it closes: the Close button, Escape here, or
 * Escape inside the mode (src/components/AmbleEmbedBridge.tsx).
 */
export default function ModeOverlay() {
  const [mode, setMode] = useState<FeedModeInfo | null>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);

  const close = useCallback(() => {
    setMode(null);
    window.dispatchEvent(new CustomEvent(DIALOGUE_CLOSE_EVENT));
  }, []);

  useEffect(() => {
    const onOpen = (event: Event) => {
      const next = modeByKey(String((event as CustomEvent<{ mode?: string }>).detail?.mode ?? ""));
      if (!next) return;
      window.dispatchEvent(new CustomEvent(DIALOGUE_OPEN_EVENT));
      setMode(next);
    };
    window.addEventListener(MODE_OPEN_EVENT, onOpen);
    return () => window.removeEventListener(MODE_OPEN_EVENT, onOpen);
  }, []);

  useEffect(() => {
    if (!mode) return;
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== window.location.origin) return; // only this site's own pages
      if (isCloseRequest(event, window.location.origin, frameRef.current?.contentWindow ?? null)) close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      close();
    };
    window.addEventListener("message", onMessage);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("message", onMessage);
      window.removeEventListener("keydown", onKey);
    };
  }, [mode, close]);

  if (!mode) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${mode.name}, inside Amble`}
      data-testid="amble-mode-overlay"
      style={{ position: "absolute", inset: 0, zIndex: 30, display: "flex", flexDirection: "column", background: mode.color, boxShadow: "0 4px 24px rgba(0,0,0,0.5)" }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 12px", background: BAR_BG, color: BAR_TEXT, fontFamily: "system-ui, sans-serif", fontSize: 14 }}>
        <span aria-hidden="true">{mode.emoji}</span>
        <strong>{mode.name}</strong>
        <a href={mode.path} target="_blank" rel="noopener noreferrer" style={linkStyle}>Open as its own tab</a>
        <button type="button" onClick={close} style={closeStyle} data-testid="amble-mode-close">Close (Esc)</button>
      </div>
      <iframe
        ref={frameRef}
        src={mode.path}
        title={mode.name}
        data-testid="amble-mode-frame"
        onLoad={() => frameRef.current?.contentWindow?.focus()}
        style={{ flex: 1, width: "100%", border: 0, background: mode.color }}
      />
    </div>
  );
}
