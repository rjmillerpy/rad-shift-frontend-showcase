"use client";
import React, { useRef, useState } from "react";
import ReportButton from "@/components/ReportButton";
import ResizableFrame from "@/components/ResizableFrame";
import { API_URL } from "@/lib/config";

/**
 * The frame's permissions: the height reporter may run (the server's policy
 * allows no other script) and links may open in a new tab. Never
 * allow-same-origin: the canvas must not reach RadShift's cookies or page.
 */
export const CANVAS_SANDBOX = "allow-scripts allow-popups allow-popups-to-escape-sandbox";
export const CANVAS_START_HEIGHT = 240;

type Props = Readonly<{ username: string }>;

/**
 * Someone's own page (their HTML and CSS) under their profile card. It runs
 * in a sandboxed frame from the API, cleaned and with no network but
 * RadShift's images (app/profile/canvas.py). The label, the report button
 * and the switch to hide it sit outside the frame, where the canvas can't
 * cover or fake them.
 */
export default function ProfileCanvas({ username }: Props) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [hidden, setHidden] = useState(false);
  const path = `/profile/${encodeURIComponent(username)}`;

  return (
    <section aria-label={`${username}'s page`} style={{ marginTop: 12 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", fontSize: 13, marginBottom: 6, padding: "6px 10px", borderRadius: 8, background: "var(--profile-card)", color: "var(--profile-text)" }}>
        <span style={{ flex: 1 }}>Made by <span className="keep-case">@{username}</span></span>
        <button type="button" onClick={() => setHidden(!hidden)} aria-pressed={hidden}
          style={{ fontSize: 13, padding: "3px 10px", borderRadius: 6, border: "1px solid var(--profile-accent)", background: "var(--profile-card)", color: "var(--profile-text)", cursor: "pointer" }}>
          {hidden ? "Show their page" : "Plain profile"}
        </button>
        <ReportButton endpoint={`${path}/report-canvas`} subject="profile layout" />
      </div>
      {!hidden && (
        <div className="keep-case" style={{ border: "1px dashed #99a", borderRadius: 10, overflow: "hidden" }}>
          <ResizableFrame frameRef={frameRef} src={`${API_URL}${path}/canvas`} sandbox={CANVAS_SANDBOX}
            title={`${username}'s page`} initialHeight={CANVAS_START_HEIGHT} />
        </div>
      )}
    </section>
  );
}
