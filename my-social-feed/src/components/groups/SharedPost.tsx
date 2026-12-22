"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import PostActions from "@/components/PostActions";
import AiLabelBadge from "@/components/AiLabelBadge";
import AutomatedBadge from "@/components/AutomatedBadge";
import { WarningLabel } from "@/components/feedMode/BriefText";
import { postActionState } from "@/components/postActionState";
import { usePostInteractions } from "@/hooks/usePostInteractions";
import { proxyIfNeeded } from "@/lib/utils";
import { normalizePost } from "@/lib/postUtils";
import type { Post } from "@/types/post";
import { card } from "./styles";

/** A post inside a chat: the real one, so likes and reposts made here count everywhere. */
export default function SharedPost({ post: shared }: Readonly<{ post: Post }>) {
  const [post, setPost] = useState(() => normalizePost(shared));
  const [revealed, setRevealed] = useState(false);
  useEffect(() => setPost(normalizePost(shared)), [shared]);
  const setPosts = useCallback(
    (change: (prev: Post[]) => Post[]) => setPost((prev) => change([prev])[0] ?? prev),
    [],
  );
  const actions = usePostInteractions(setPosts, { onRemoved: () => {} });
  const covered = Boolean(post.content_warning) && !revealed;
  return (
    <div id={`post-${post.id}`} style={{ ...card, color: "#111", textAlign: "left", maxWidth: 420 }}>
      <Link href={`/profile/${encodeURIComponent(post.username)}`} className="keep-case" style={{ fontWeight: 700, color: "#0056b3" }}>{post.username}</Link>
      <AiLabelBadge label={post.ai_label} />
      <AutomatedBadge automated={post.automated} />
      {covered ? (
        <p>
          <WarningLabel warning={post.content_warning ?? ""} />{" "}
          <button type="button" onClick={() => setRevealed(true)}>Show post</button>
        </p>
      ) : (
        <>
          <p className="keep-case" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{post.text}</p>
          {post.image_url && (
            <img src={proxyIfNeeded(post.image_url)} crossOrigin="anonymous" alt="Post" style={{ maxWidth: "100%", borderRadius: 8 }} />
          )}
        </>
      )}
      <Link href={`/post/${post.id}`} style={{ fontSize: 13, color: "#0056b3" }}>Open post</Link>
      <PostActions
        {...postActionState(post)}
        {...actions}
        hasMetadata={false}
        index={0}
        metadataExpanded={false}
        onToggleMetadata={() => {}}
        variant="compact"
        hideSlop
        hideQuote
      />
    </div>
  );
}
