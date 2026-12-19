"use client";

import { useState } from "react";
import api from "@/lib/api";
import type { Post } from "@/types/post";
import ComposerBox from "./ComposerBox";

type Props = {
  post: Post;
  onPosted: () => void;
  onClose: () => void;
};

export default function ReplyComposer({ post, onPosted, onClose }: Props) {
  const [replyText, setReplyText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit() {
    if (!replyText.trim() || busy) return;
    setBusy(true);
    setError("");

    try {
      await api.post("/posts/add", new URLSearchParams({
        text: replyText,
        post_metadata: JSON.stringify({}),
        is_draft: "false",
        is_reply: "true",
        parent_post_id: String(post.id),
      }));
      onPosted();
    } catch (cause) {
      console.error("Error posting reply:", cause);
      setError("Couldn’t post your reply. Your text is still here.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ComposerBox
      kind="reply"
      title={`Reply to @${post.username}`}
      accent="var(--accent)"
      tint="var(--mat-panel)"
      value={replyText}
      onChange={setReplyText}
      placeholder="Write a reply..."
      submitLabel="Post Reply"
      onSubmit={handleSubmit}
      onClose={onClose}
      busy={busy}
      error={error}
    />
  );
}
