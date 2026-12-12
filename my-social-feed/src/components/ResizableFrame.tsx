"use client";
import React, { useCallback, useEffect, useRef, useState, type RefObject } from "react";

/** The tallest a widget may make its own frame, so it can't push the page away. */
export const MAX_FRAME_HEIGHT = 2400;
export const MIN_FRAME_HEIGHT = 120;
const KEY_STEP = 40;
/** Posted by the backend's app/widgets/size_reporter.js. */
const SIZE_MESSAGE = "radshift:size";
/** A frame sandboxed without allow-same-origin always reports this origin. */
export const SANDBOX_ORIGIN = "null";

export const clampHeight = (height: number) => Math.round(Math.min(MAX_FRAME_HEIGHT, Math.max(MIN_FRAME_HEIGHT, height)));

type Props = {
  frameRef: RefObject<HTMLIFrameElement | null>;
  /** Where the widget lives; or `srcDoc`, the document itself (an editor's preview). */
  src?: string;
  srcDoc?: string;
  sandbox: string;
  title: string;
  /** The widget's own size: the frame never fits itself smaller than this. */
  initialHeight: number;
  frameStyle?: React.CSSProperties;
};

/**
 * A sandboxed widget frame that grows to fit its content (a controls panel
 * opening, say) and that the viewer can resize by dragging the bar under it
 * or with the arrow keys. Only this frame's own messages count, and the
 * height stays between the widget's size and MAX_FRAME_HEIGHT. Once the
 * viewer resizes by hand the content no longer moves it; a double-click on
 * the bar hands control back.
 */
export default function ResizableFrame({ frameRef, src, srcDoc, sandbox, title, initialHeight, frameStyle }: Props) {
  const [height, setHeight] = useState(() => clampHeight(initialHeight));
  const manual = useRef(false);
  const drag = useRef<{ startY: number; startHeight: number } | null>(null);

  useEffect(() => {
    manual.current = false;
    setHeight(clampHeight(initialHeight));
  }, [initialHeight]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== SANDBOX_ORIGIN || e.source !== frameRef.current?.contentWindow) return;
      if (e.data?.type !== SIZE_MESSAGE || manual.current) return;
      const reported = Number(e.data.height);
      if (!Number.isFinite(reported)) return;
      setHeight(clampHeight(Math.max(initialHeight, reported)));
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [frameRef, initialHeight]);

  const resizeTo = useCallback((next: number) => {
    manual.current = true;
    setHeight(clampHeight(next));
  }, []);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { startY: e.clientY, startHeight: height };
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (drag.current) resizeTo(drag.current.startHeight + e.clientY - drag.current.startY);
  };
  const onPointerUp = () => { drag.current = null; };
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowDown") { e.preventDefault(); resizeTo(height + KEY_STEP); }
    if (e.key === "ArrowUp") { e.preventDefault(); resizeTo(height - KEY_STEP); }
  };
  const fitAgain = () => {
    manual.current = false;
    setHeight(clampHeight(initialHeight));
  };

  return (
    <div>
      <iframe ref={frameRef} src={src} srcDoc={srcDoc} sandbox={sandbox} title={title}
        style={{ display: "block", width: "100%", border: 0, background: "#fff", ...frameStyle, height }} />
      <div role="separator" aria-orientation="horizontal" aria-label={`Resize ${title}`} tabIndex={0}
        aria-valuenow={height} aria-valuemin={MIN_FRAME_HEIGHT} aria-valuemax={MAX_FRAME_HEIGHT}
        title="Drag to resize · double-click to fit the content again"
        onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown} onDoubleClick={fitAgain} onClick={(e) => e.stopPropagation()}
        style={{ height: 14, cursor: "ns-resize", touchAction: "none", display: "flex", alignItems: "center", justifyContent: "center", userSelect: "none" }}>
        <span aria-hidden="true" style={{ width: 40, height: 4, borderRadius: 2, background: "#99a" }} />
      </div>
    </div>
  );
}
