"use client";
import React, { useEffect, useRef } from "react";
import type { Dunk } from "@/types/dunk";

export const DUNK_SHOW_MS = 7000;
const PREVIEW_CHARS = 180;

const clip = (text: string) => (text.length > PREVIEW_CHARS ? `${text.slice(0, PREVIEW_CHARS)}…` : text);

// The ball drops onto the post and the post takes the hit. Without motion
// (prefers-reduced-motion) the same scene stands still.
const CSS = `
@keyframes dunk-ball { 0% { transform: translate(-140px, -220px) rotate(0) } 55% { transform: translate(0, -10px) rotate(300deg) } 70% { transform: translate(0, 30px) rotate(360deg) } 100% { transform: translate(0, 0) rotate(420deg) } }
@keyframes dunk-hit { 0%, 55% { transform: none } 62% { transform: translateY(14px) rotate(-1.5deg) } 72% { transform: translateY(-4px) } 100% { transform: none } }
@keyframes dunk-word { 0%, 55% { opacity: 0; transform: scale(.4) } 70% { opacity: 1; transform: scale(1.2) } 100% { opacity: 1; transform: scale(1) } }
.dunk-ball { animation: dunk-ball 1.1s cubic-bezier(.3,.7,.4,1) both }
.dunk-card { animation: dunk-hit 1.1s ease-out both }
.dunk-word { animation: dunk-word 1.1s ease-out both }
@media (prefers-reduced-motion: reduce) { .dunk-ball, .dunk-card, .dunk-word { animation: none } }
`;

type Props = Readonly<{ dunk: Dunk; onDone: () => void }>;

/** One dunk, over the page: the post, the ball, the caption. Esc, the button or time closes it. */
export default function DunkOverlay({ dunk, onDone }: Props) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const youWon = dunk.kind === "you_ratioed";
  const caption = youWon ? `You ratioed @${dunk.post_author}!` : "You got ratioed!";

  useEffect(() => {
    closeRef.current?.focus();
    const timer = setTimeout(onDone, DUNK_SHOW_MS);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onDone(); };
    window.addEventListener("keydown", onKey);
    return () => { clearTimeout(timer); window.removeEventListener("keydown", onKey); };
  }, [onDone]);

  return (
    <div role="dialog" aria-modal="true" aria-label={caption}
      style={{ position: "fixed", inset: 0, zIndex: 10_000, background: "rgba(10,8,30,.72)", display: "flex", alignItems: "center", justifyContent: "center", padding: 16 }}>
      <style>{CSS}</style>
      <div style={{ position: "relative", maxWidth: 440, width: "100%", textAlign: "center" }}>
        <div className="dunk-word" aria-hidden="true"
          style={{ fontSize: 44, fontWeight: 900, letterSpacing: 2, color: youWon ? "#ffd84f" : "#ff6b4a", textShadow: "3px 3px 0 #000" }}>
          {youWon ? "SLAM DUNK" : "RATIO'D"}
        </div>
        <span className="dunk-ball" aria-hidden="true" style={{ display: "inline-block", fontSize: 56, margin: "4px 0" }}>🏀</span>
        <div className="dunk-card" style={{ background: "#fff", color: "#222", borderRadius: 12, padding: 16, textAlign: "left", boxShadow: "0 8px 30px #0008" }}>
          <div className="keep-case" style={{ fontWeight: 700, marginBottom: 6 }}>@{dunk.post_author}</div>
          <p className="keep-case" style={{ margin: 0, whiteSpace: "pre-wrap" }}>{clip(dunk.post_text)}</p>
          {youWon && dunk.reply_text && (
            <p style={{ margin: "10px 0 0", paddingLeft: 10, borderLeft: "3px solid #ffb000" }}>
              <strong>Your reply:</strong> <span className="keep-case">{clip(dunk.reply_text)}</span>
            </p>
          )}
        </div>
        <p style={{ color: "#fff", fontSize: 18, fontWeight: 700, margin: "14px 0 10px" }}>{youWon ? <>You ratioed <span className="keep-case">@{dunk.post_author}</span>!</> : caption}</p>
        <button ref={closeRef} type="button" onClick={onDone}>Nice</button>
      </div>
    </div>
  );
}
