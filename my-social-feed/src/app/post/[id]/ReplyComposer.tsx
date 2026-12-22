"use client";

import { useState } from "react";
import api from "@/lib/api";
import type { Post } from "@/types/post";
import ReplyExtras from "@/components/replyExtras/ReplyExtras";
import {
  appendReplyExtras,
  replyErrorMessage,
  type ReplyExtrasValue,
} from "@/components/replyExtras/replyExtras";
import ComposerBox from "./ComposerBox";

type Props = {
  post: Post;
  onPosted: () => void;
  onClose: () => void;
};

export default function ReplyComposer(props: Props) {
  return <ReplyComposerForm key={props.post.id} {...props} />;
}

function ReplyComposerForm({ post, onPosted, onClose }: Props) {
  const [replyText, setReplyText] = useState("");
  const [extras, setExtras] = useState<ReplyExtrasValue>({});
  const [resetKey, setResetKey] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit() {
    if (!replyText.trim() || busy) return;

    setBusy(true);
    setError("");

    const body = new URLSearchParams({
      text: replyText,
      post_metadata: JSON.stringify({}),
      is_draft: "false",
      is_reply: "true",
      parent_post_id: String(post.id),
    });

    appendReplyExtras(body, extras);

    try {
      await api.post("/posts/add", body);
    } catch (cause) {
      console.error("Error posting reply:", cause);
      setError(replyErrorMessage(cause));
      return;
    } finally {
      setBusy(false);
    }

    setReplyText("");
    setExtras({});
    setResetKey((current) => current + 1);
    onPosted();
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
      afterInput={
        <ReplyExtras
          key={resetKey}
          value={extras}
          onChange={(next) => {
            setExtras(next);
            setError("");
          }}
          parentText={post.content_warning ? undefined : post.text}
          parentUsername={post.username}
          disabled={busy}
        />
      }
    />
  );
}
