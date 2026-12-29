"use client";
import React from "react";
import AiLabelBadge from "@/components/AiLabelBadge";
import BlackpillBadge from "@/components/BlackpillBadge";
import AutomatedBadge from "@/components/AutomatedBadge";
import CommunityNote from "@/components/CommunityNote";
import PostActions from "@/components/PostActions";
import WidgetEmbed from "@/components/WidgetEmbed";
import { postActionState } from "@/components/postActionState";
import WarningCover from "@/components/feedMode/WarningCover";
import { OtherSideSlot } from "@/components/feedMode/OtherSideSlot";
import { useSeen } from "@/hooks/useSeen";
import type { usePostInteractions } from "@/hooks/usePostInteractions";
import type { Post } from "@/types/post";

export type Interactions = ReturnType<typeof usePostInteractions>;

interface Props {
  post: Post;
  index: number;
  interactions: Interactions;
  /** The warning cover's background, to sit in the mode's look. */
  coverBackground?: string;
  /** Dense cards use fewer visible actions than single-post readers. */
  variant?: "compact" | "standard";
  /** Leave out the like/repost/... row (a mode with controls of its own). */
  hideActions?: boolean;
  /** How the mode draws the post's words and media; covered while the post has a warning. */
  children: React.ReactNode;
}

/**
 * The parts of a post every mode must show the same way, around the mode's
 * own drawing of it: the AI label, the content-warning cover (words, media
 * and community note stay behind it until the reader asks), the community
 * note, and the actions. Phase 2's rules, once, for every Phase 5 mode.
 */
export default function SafePost({
  post, index, interactions, coverBackground, hideActions = false,
  variant = "compact", children,
}: Props) {
  const seenRef = useSeen(interactions.token ? post.id : null);
  const slot = React.useContext(OtherSideSlot);
  // A plain block supplies an observable box without adding padding or margins.
  const ordinaryPost = (
    <div ref={seenRef} className="rs-safe-post">
      <AiLabelBadge label={post.ai_label} />
      <BlackpillBadge blackpill={post.blackpill} />
      <AutomatedBadge automated={post.automated} />
      {/* Keyed by post: modes that swap posts in place must not carry a reveal over. */}
      <WarningCover key={`cover-${post.id}`} post={post} background={coverBackground}>
        {children}
        {post.widget && <WidgetEmbed widget={post.widget} />}
        <CommunityNote postId={post.id} note={post.community_note} canAddNote={Boolean(interactions.token) && !post.is_me} />
      </WarningCover>
      {!hideActions && (
        <PostActions
          key={`actions-${post.id}`}
          {...postActionState(post)}
          {...interactions}
          index={index}
          metadataExpanded={false}
          onToggleMetadata={() => undefined}
          variant={variant}
        />
      )}
    </div>
  );

  if (slot?.afterId !== post.id) return ordinaryPost;

  return (
    <>
      {ordinaryPost}
      {slot.render(interactions)}
    </>
  );
}
