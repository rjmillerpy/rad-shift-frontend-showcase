"use client";

import React from "react";
import type { Bubble } from "./types";

type Props = {
  bubble: Bubble;
  dimIfZoomed: boolean;
  onClick: () => void;
};

export default function OverviewBubble({ bubble, dimIfZoomed, onClick }: Props) {
  // Project the existing drift into a small envelope within a reserved grid cell.
  // Neighbouring cells never share their movement or hover space.
  const style = {
    "--topic-color": bubble.color,
    "--drift-x": `${Math.sin(bubble.x / 64) * 3}px`,
    "--drift-y": `${Math.sin(bubble.y / 58) * 4}px`,
    "--topic-size": `${bubble.isFeed ? 100 : 88 + (bubble.size - 70) * 0.5}%`,
  } as React.CSSProperties;

  return (
    <div className="bubble-slot" style={style}>
      <button
        type="button"
        className="bubble-topic"
        data-feed={bubble.isFeed}
        disabled={dimIfZoomed}
        onClick={onClick}
        title={bubble.label}
        aria-label={bubble.label}
      >
        <span>{bubble.label}</span>
      </button>
    </div>
  );
}
