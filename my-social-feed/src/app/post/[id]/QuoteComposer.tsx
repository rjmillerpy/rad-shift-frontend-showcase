"use client";

import { useState } from "react";
import api from "@/lib/api";
import type { Post } from "@/types/post";
import { Surface } from "@/components/softtouch/Surface";
import { quotedBrief } from "@/components/feedMode/postSafety";
import { QUOTED_TEXT_PREVIEW_CHARS } from "./constants";
import ComposerBox from "./ComposerBox";

type Props = {
  post: Post;
  onClose: () => void;
};

export default function QuoteComposer({ post, onClose }: Props) {
  const [quoteText, setQuoteText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit() {
    if (!quoteText.trim() || busy) return;
    setBusy(true);
    setError("");

    try {
      await api.post("/posts/add", new URLSearchParams({
        text: quoteText,
        post_metadata: JSON.stringify({}),
        is_draft: "false",
        parent_post_id: String(post.id),
      }));
      alert("Quote posted!");
      onClose();
    } catch (cause) {
      console.error("Error posting quote:", cause);
      setError("Couldn’t post your quote. Your text is still here.");
    } finally {
      setBusy(false);
    }
  }

  const text = quotedBrief(post);
  const preview = text.length > QUOTED_TEXT_PREVIEW_CHARS
    ? `${text.slice(0, QUOTED_TEXT_PREVIEW_CHARS)}…`
    : text;

  return (
    <ComposerBox
      kind="quote"
      title={`Quoting @${post.username}`}
      accent="var(--accent)"
      tint="var(--mat-panel)"
      value={quoteText}
      onChange={setQuoteText}
      placeholder="Add your thoughts..."
      submitLabel="Post Quote"
      onSubmit={handleSubmit}
      onClose={onClose}
      busy={busy}
      error={error}
    >
      <Surface surfaceRole="well" className="rs-inset">
        <p className="rs-quote-copy">{preview}</p>
      </Surface>
    </ComposerBox>
  );
}
