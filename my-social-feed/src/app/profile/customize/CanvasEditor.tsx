"use client";
import React, { useEffect, useRef, useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import ResizableFrame from "@/components/ResizableFrame";
import { CANVAS_SANDBOX, CANVAS_START_HEIGHT } from "@/components/profile/ProfileCanvas";
import { CANVAS_TEMPLATES } from "./canvasTemplates";

/** The server's limit on each box (app/profile/constants.py). */
export const CANVAS_MAX_CHARS = 20_000;
export const PREVIEW_DELAY_MS = 500;

type Canvas = { html: string; css: string };
type Props = Readonly<{ onSaved: (hasCanvas: boolean) => void }>;

const box: React.CSSProperties = { width: "100%", minHeight: 160, fontFamily: "ui-monospace, monospace", fontSize: 13, padding: 8, borderRadius: 6, border: "1px solid #bbc", boxSizing: "border-box" };

/**
 * Write your own page in HTML and CSS, or start from a template. The preview
 * is the server's cleaned version, in the same locked frame visitors get,
 * so what you see is exactly what they will.
 */
export default function CanvasEditor({ onSaved }: Props) {
  const [canvas, setCanvas] = useState<Canvas>({ html: "", css: "" });
  const [undo, setUndo] = useState<Canvas | null>(null);
  const [preview, setPreview] = useState("");
  const [status, setStatus] = useState<React.ReactNode>("");
  const frameRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    api.get("/profile/me/canvas")
      .then((res) => setCanvas({ html: res.data.html ?? "", css: res.data.css ?? "" }))
      .catch(() => setStatus("Couldn't load your page."));
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      api.post("/profile/me/canvas/preview", canvas)
        .then((res) => setPreview(res.data.document ?? ""))
        .catch((error: unknown) => setStatus(errorDetail(error, "Couldn't preview your page.")));
    }, PREVIEW_DELAY_MS);
    return () => clearTimeout(timer);
  }, [canvas]);

  const applyTemplate = (name: string) => {
    const template = CANVAS_TEMPLATES.find((t) => t.name === name);
    if (!template) return;
    setUndo(canvas);
    setCanvas({ html: template.html, css: template.css });
    setStatus(<>Started from &quot;<span className="keep-case">{template.name}</span>&quot;. Not saved yet.</>);
  };

  const save = async (next: Canvas, done: string) => {
    try {
      await api.put("/profile/me/canvas", next);
      setCanvas(next);
      onSaved(Boolean(next.html || next.css));
      setStatus(done);
    } catch (error: unknown) {
      setStatus(errorDetail(error, "Couldn't save your page."));
    }
  };

  return (
    <fieldset style={{ border: "1px solid #ccd", borderRadius: 8, padding: 12, display: "grid", gap: 10 }}>
      <legend style={{ fontWeight: 600 }}>Your own page (<span className="keep-case">HTML</span> and <span className="keep-case">CSS</span>)</legend>
      <p style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>
        Shown under your profile card. Anything goes visually: colours, animation, marquees, layouts.
        Scripts, forms and pictures from other sites are removed; use pictures you&apos;ve uploaded to RadShift.
      </p>
      <label style={{ fontSize: 14 }}>
        Start from a template{" "}
        <select value="" onChange={(e) => applyTemplate(e.target.value)}>
          <option value="">Choose…</option>
          {CANVAS_TEMPLATES.map((t) => <option key={t.name} value={t.name}>{t.name}</option>)}
        </select>
        {undo && (
          <button type="button" style={{ marginLeft: 8 }} onClick={() => { setCanvas(undo); setUndo(null); setStatus("Put back what you had."); }}>
            Undo template
          </button>
        )}
      </label>
      <label style={{ fontSize: 14 }}>
        <span className="keep-case">HTML</span> <small>({canvas.html.length.toLocaleString()} / {CANVAS_MAX_CHARS.toLocaleString()})</small>
        <textarea value={canvas.html} maxLength={CANVAS_MAX_CHARS} spellCheck={false} style={box}
          onChange={(e) => setCanvas({ ...canvas, html: e.target.value })} />
      </label>
      <label style={{ fontSize: 14 }}>
        <span className="keep-case">CSS</span> <small>({canvas.css.length.toLocaleString()} / {CANVAS_MAX_CHARS.toLocaleString()})</small>
        <textarea value={canvas.css} maxLength={CANVAS_MAX_CHARS} spellCheck={false} style={box}
          onChange={(e) => setCanvas({ ...canvas, css: e.target.value })} />
      </label>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <button type="button" onClick={() => save(canvas, "Your page is saved.")}>Save page</button>
        <button type="button" onClick={() => save({ html: "", css: "" }, "Your page is removed.")}>Remove page</button>
      </div>
      <p role="status" style={{ margin: 0, minHeight: "1.2em", fontSize: 14 }}>{status}</p>
      <div>
        <h3 style={{ fontSize: 14, margin: "0 0 6px" }}>How visitors will see it</h3>
        <div style={{ border: "1px dashed #99a", borderRadius: 10, overflow: "hidden" }}>
          <ResizableFrame frameRef={frameRef} srcDoc={preview} sandbox={CANVAS_SANDBOX}
            title="Your page preview" initialHeight={CANVAS_START_HEIGHT} />
        </div>
      </div>
    </fieldset>
  );
}
