"use client";

import React, { useState } from "react";
import type { Post } from "@/types/post";
import { WarningLabel } from "@/components/feedMode/BriefText";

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
export default function WarningCover({
  post,
  background = "#f3f3f3",
  color = background === "#f3f3f3" ? "#222" : "var(--surface-ink, inherit)",
  children,
}: Props) {
  // Remember which warning was revealed, not just that one was: a warning
  // added or changed while the post is on screen covers it again. Callers that
  // swap posts in place (Deck, Radio, Garden, Dungeon) also key this by post id
  // (SafePost), so the next post never inherits a reveal.
  const [revealedWarning, setRevealedWarning] = useState<string | null>(null);
  const warning = post.content_warning;

  if (!warning || revealedWarning === warning) return <>{children}</>;

  return (
    <div role="note" className="rs-warning" style={{ background, color }}>
      <span>
        <WarningLabel warning={warning} />
      </span>
      <button type="button" onClick={() => setRevealedWarning(warning)}>
        Show post
      </button>
    </div>
  );
}
