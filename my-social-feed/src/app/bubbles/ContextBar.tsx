"use client";

import React from "react";
import type { NavHistoryEntry, TopicDef } from "./types";
import type { Post } from "@/types/post";

type Props = {
  navHistory: NavHistoryEntry[];
  selectedTopic: TopicDef | null;
  selectedPost: Post | null;
  sessionGoal: string | null;
  focusTimer: number;
  depthLevel: number;
  onTakeBreak: () => void;
};

function preview(post: Post, length: number) {
  return post.text.length > length
    ? `${post.text.slice(0, length)}…`
    : post.text || `@${post.username}`;
}

export default function ContextBar({
  navHistory,
  selectedTopic,
  selectedPost,
  sessionGoal,
  focusTimer,
  depthLevel,
  onTakeBreak,
}: Props) {
  const currentLabel = selectedPost
    ? preview(selectedPost, 25)
    : selectedTopic?.label;

  return (
    <header className="bubble-context" data-testid="context-bar">
      <div className="bubble-path">
        {sessionGoal && (
          <span data-testid="session-goal" className="bubble-session">
            <strong>Intention</strong> <span className="keep-case">{sessionGoal}</span>
          </span>
        )}

        <div className="bubble-crumbs">
          <span>Path</span>
          {navHistory.length > 3 && <span aria-hidden="true">…</span>}
          {navHistory.slice(-3).map((entry, index) => (
            <React.Fragment key={index}>
              <span className={entry.post ? "keep-case" : undefined}>
                {entry.post
                  ? preview(entry.post, 20)
                  : entry.topic?.label || "Overview"}
              </span>
              <span aria-hidden="true">›</span>
            </React.Fragment>
          ))}
          <strong data-bubble-heading="" tabIndex={-1} className={selectedPost ? "keep-case" : undefined}>{currentLabel}</strong>
        </div>
      </div>

      <div className="bubble-context-tools">
        <span data-testid="focus-timer" className="bubble-timer">
          {Math.floor(focusTimer / 60)}:{String(focusTimer % 60).padStart(2, "0")}
          {focusTimer < 30 && <span> stay longer</span>}
        </span>
        <span data-testid="depth-indicator">Depth {depthLevel}</span>
        <button type="button" data-testid="take-break" onClick={onTakeBreak}>
          Take a break
        </button>
      </div>
    </header>
  );
}
