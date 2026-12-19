"use client";
import React, { useState } from "react";
import type { Post } from "@/types/post";

interface Props {
  post: Pick<Post, "content_warning">;
  /** The cover's colours, to sit in the mode's look. */
  background?: string;
  color?: string;
  /** What the post shows once revealed, or straight away when it has no warning. */
  children: React.ReactNode;
}

/**
 * A post's content warning, for every feed mode: until the reader chooses
 * to see it, the post's words and media stay hidden behind the warning
 * (the same rule as PostCard). Phase 2 built warnings; most modes laid posts
 * out by hand and never showed them.
 */
export default function WarningCover({ post, background = "#f3f3f3", color = background === "#f3f3f3" ? "#222" : "inherit", children }: Props) {
  const [revealed, setRevealed] = useState(false);
  if (!post.content_warning || revealed) return <>{children}</>;
  return (
    <div role="note" style={{ padding: "10px 12px", borderRadius: 8, background, color, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
      <span>Content warning: {post.content_warning}</span>
      <button type="button" onClick={() => setRevealed(true)}>
        Show post
      </button>
    </div>
  );
}
