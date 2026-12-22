"use client";
import React, { useRef, useState } from "react";
import Link from "next/link";
import { API_URL } from "@/lib/config";
import ResizableFrame from "@/components/ResizableFrame";
import type { SharedWidget } from "@/types/post";

type Props = { widget: SharedWidget };

/** A click on the embed's own controls is for the embed, not the post around it. */
const keepClick = (e: React.MouseEvent) => e.stopPropagation();

/**
 * A store widget shared in a post, played inside it. It loads only when the
 * reader presses Play, so a feed of shared games doesn't start them all, and
 * it runs in the same sandbox as the store's own page (scripts and forms, no
 * same-origin access). The store only renders approved widgets. The frame
 * grows to fit the widget and the reader can drag it taller.
 */
export default function WidgetEmbed({ widget }: Props) {
  const [playing, setPlaying] = useState(false);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const label = `${widget.icon_emoji ?? "🧩"} ${widget.title}`;

  return (
    <div data-testid={`widget-embed-${widget.id}`}
      style={{ margin: "8px 0", border: "1px solid #ccd", borderRadius: 10, overflow: "hidden", background: "#f7f7fb", maxWidth: "100%" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, padding: "8px 10px", fontSize: 14, color: "#222" }}>
        <strong className="keep-case" style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{label}</strong>
        <Link href={`/widgets/${widget.id}`} onClick={keepClick} style={{ fontSize: 12, color: "#3557c4" }}>In the store</Link>
        {playing && (
          <button type="button" onClick={(e) => { keepClick(e); setPlaying(false); }} style={{ fontSize: 12, padding: "3px 10px", borderRadius: 6, border: "1px solid #99a", background: "#fff", color: "#222", cursor: "pointer" }}>
            Stop
          </button>
        )}
      </div>
      {playing ? (
        <div style={{ maxWidth: widget.width, margin: "0 auto" }}>
          <ResizableFrame frameRef={frameRef} src={`${API_URL}/widgets/${widget.id}/render`}
            sandbox="allow-scripts allow-forms" title={widget.title} initialHeight={widget.height} />
        </div>
      ) : (
        <button type="button" onClick={(e) => { keepClick(e); setPlaying(true); }} aria-label={`Play ${widget.title}`}
          style={{ display: "block", width: "100%", padding: "22px 0", border: 0, borderTop: "1px solid #ccd", background: "#eef0fa", cursor: "pointer", fontSize: 16, color: "#2a2f55" }}>
          ▶ Play
        </button>
      )}
    </div>
  );
}
