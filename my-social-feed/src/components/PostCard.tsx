"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Panel } from "@/components/softtouch/Panel";
import PostAuthor from "@/components/social/PostAuthor";
import PostCover from "@/components/social/PostCover";
import EditablePostText from "@/components/social/EditablePostText";
import usePostChanges, { type PostChanges } from "@/components/social/usePostChanges";
import PostActions from "@/components/PostActions";
import { postActionState } from "@/components/postActionState";
import ReplyThread from "@/components/ReplyThread";
import AudioPlayer from "@/components/AudioPlayer";
import VideoPlayer from "@/components/VideoPlayer";
import QuotedPostPreview from "@/components/QuotedPostPreview";
import WidgetEmbed from "@/components/WidgetEmbed";
import PostMetadataExpansion from "@/components/PostMetadataExpansion";
import PostSourceBadge from "@/components/PostSourceBadge";
import LinkCard from "@/components/LinkCard";
import CommunityNote from "@/components/CommunityNote";
import AiLabelBadge from "@/components/AiLabelBadge";
import BlackpillBadge from "@/components/BlackpillBadge";
import AutomatedBadge from "@/components/AutomatedBadge";
import { useSeen } from "@/hooks/useSeen";
import { proxyIfNeeded } from "@/lib/utils";
import type { Post, ReactionResult } from "@/types/post";
import { FEED_IMAGE_SIZES, srcSetFor } from "@/lib/imageVariants";

const ImageGallery = dynamic(() => import("@/components/ImageGallery"), {
  ssr: false,
});

export type PostCardProps = {
  post: Post;
  changes?: PostChanges;
  index: number;
  token: string | null;
  onToggleLike: (postId: number) => void | Promise<void>;
  onRepost: (postId: number) => void | Promise<void>;
  onShare: (postId: number) => void | Promise<void>;
  onToggleSave: (postId: number) => Promise<boolean> | boolean;
  onToggleLaugh: (postId: number) => void | Promise<void>;
  onMarkSlop: (postId: number, reason: string) => Promise<void> | void;
  onReport: (postId: number, reason: string) => Promise<void> | void;
  onQuote: (postId: number) => void;
  onFollowToggle: (username: string, isFollowed: boolean) => void;
  onToggleReplies: (postId: number) => void;
  onFetchReplies: (postId: number) => Promise<void>;
  openReplies: Record<number, boolean>;
  repliesByPost: Record<number, Post[]>;
  onSaveForLater?: (postId: number) => void;
  onReactionChange?: (result: ReactionResult) => void;
};

function PostCard({
  post: original,
  changes: sharedChanges,
  index,
  token,
  onFollowToggle,
  onFetchReplies,
  openReplies,
  repliesByPost,
  onSaveForLater,
  onReactionChange,
  ...actions
}: PostCardProps) {
  const local = usePostChanges();
  const changes = sharedChanges ?? local.controls;
  const post = changes.read(original);
  const [expandedMetadata, setExpandedMetadata] = useState(false);
  const seenRef = useSeen(token && post ? post.id : null);

  if (!post) return sharedChanges ? null : local.status;

  const source = post.post_metadata?.source;
  const linkCard = post.post_metadata?.link_card;

  return (
    <>
      {!sharedChanges && local.status}
      <Panel ref={seenRef} as="article" id={`post-${post.id}`} className="rs-post">
        <PostAuthor post={post} token={token} onFollowToggle={onFollowToggle} />
        <AiLabelBadge label={post.ai_label} />
        <BlackpillBadge blackpill={post.blackpill} />
        <AutomatedBadge automated={post.automated} />

        <PostCover key={post.id} warning={post.content_warning}>
          {source && !linkCard && <PostSourceBadge source={source} />}

          <EditablePostText
            key={post.id}
            post={post}
            token={token}
            changes={changes}
            subject={post.parent_post_id != null ? "reply" : "post"}
          >
            {linkCard ? (
              <LinkCard linkCard={linkCard} source={source} bodyText={post.text} />
            ) : (
              <Link href={`/post/${post.id}`} className="rs-words-link">
                <p className="rs-words keep-case">{post.text}</p>
              </Link>
            )}
          </EditablePostText>

          <QuotedPostPreview
            quotedPost={post.quoted_post}
            unavailable={post.quote_unavailable}
          />

          {post.widget && <WidgetEmbed widget={post.widget} />}

          {post.image_urls && post.image_urls.length > 1 ? (
            <div className="rs-media-slot">
              <ImageGallery images={post.image_urls} variants={post.image_variants} />
            </div>
          ) : post.image_url ? (
            <img
              className="rs-media"
              src={proxyIfNeeded(post.image_url)}
              srcSet={srcSetFor(post.image_variants, post.image_url, proxyIfNeeded)}
              sizes={FEED_IMAGE_SIZES}
              crossOrigin="anonymous"
              alt="Post"
              width={800}
              height={500}
            />
          ) : null}

          {post.video_url && (
            <VideoPlayer src={post.video_url} metadata={post.media_metadata} />
          )}

          {post.audio_url && (
            <AudioPlayer
              src={post.audio_url}
              postId={post.id}
              username={post.username}
              text={post.text}
              metadata={post.media_metadata}
            />
          )}

          <CommunityNote
            postId={post.id}
            note={post.community_note}
            canAddNote={Boolean(token) && !post.is_me}
          />

          {post.post_metadata && expandedMetadata && (
            <div className="rs-meta">
              <PostMetadataExpansion metadata={post.post_metadata} />
            </div>
          )}

          <PostActions
            {...postActionState(post)}
            {...actions}
            index={index}
            signedIn={Boolean(token)}
            metadataExpanded={expandedMetadata}
            onToggleMetadata={() => setExpandedMetadata((previous) => !previous)}
            showReactionNotes={Boolean(openReplies[post.id])}
            onSaveForLater={onSaveForLater}
            onReactionChange={onReactionChange}
          />
        </PostCover>

        <ReplyThread
          {...actions}
          parentId={post.id}
          token={token}
          openReplies={openReplies}
          repliesByPost={repliesByPost}
          onFetchReplies={onFetchReplies}
          changes={changes}
        />
      </Panel>
    </>
  );
}

export default React.memo(PostCard);
