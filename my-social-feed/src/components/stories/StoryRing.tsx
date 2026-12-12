"use client";
import React, { useState } from "react";
import type { Story } from "@/types/story";
import StoryViewer from "./StoryViewer";

type Props = Readonly<{ username: string; count: number; seen: boolean }>;

/** "Stories (n)" on a profile: a bright ring while there's one you haven't seen. Opens the viewer. */
export default function StoryRing({ username, count: initialCount, seen: initiallySeen }: Props) {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(initialCount);
  const [seen, setSeen] = useState(initiallySeen);
  if (count === 0) return null;

  const closed = (stories: Story[]) => {
    setOpen(false);
    setCount(stories.length);
    setSeen(stories.every((s) => s.seen || s.is_mine));
  };

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}
        aria-label={`View ${username}'s stories, ${count} ${count === 1 ? "story" : "stories"}${seen ? ", all seen" : ", new"}`}
        style={{ border: "none", padding: 3, borderRadius: 999, cursor: "pointer",
          background: seen ? "#9aa0ad" : "linear-gradient(45deg, #ffb000, #ff3d77, #8a3dff)" }}>
        <span style={{ display: "block", padding: "4px 12px", borderRadius: 999, background: "var(--profile-card, #fff)", color: "var(--profile-text, #222)", fontSize: 14, fontWeight: 600 }}>
          ● Stories ({count})
        </span>
      </button>
      {open && <StoryViewer username={username} onClose={closed} />}
    </>
  );
}
