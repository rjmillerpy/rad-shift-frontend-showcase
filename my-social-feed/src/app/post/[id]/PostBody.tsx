"use client";

import type { Post } from "@/types/post";
import { Panel } from "@/components/softtouch/Panel";
import PostAuthor from "@/components/social/PostAuthor";
import PostCover from "@/components/social/PostCover";
import AiLabelBadge from "@/components/AiLabelBadge";
import CommunityNote from "@/components/CommunityNote";
import PostActions from "@/components/PostActions";
import WidgetEmbed from "@/components/WidgetEmbed";
import QuotedPostPreview from "@/components/QuotedPostPreview";
import { postActionState } from "@/components/postActionState";
import { hasExpandableMetadata } from "@/components/PostMetadataExpansion";
import { proxyIfNeeded } from "@/lib/utils";
import { FEED_IMAGE_SIZES, srcSetFor } from "@/lib/imageVariants";

type Props = {
  post: Post;
  token: string | null;
  expandedMetadata: boolean;
  onToggleMetadata: () => void;
  onFollowToggle: (username: string, isFollowed: boolean) => void;
  onToggleLike: (postId: number) => void;
  onRepost: (postId: number) => void;
  onShare: (postId: number) => void;
  onToggleSave: (postId: number) => Promise<boolean> | boolean;
  onToggleLaugh: (postId: number) => void;
  onMarkSlop: (postId: number, reason: string) => void;
  onReport: (postId: number, reason: string) => void;
  onQuote: () => void;
  onToggleReplies: (postId: number) => void;
};

export default function PostBody({
  post, token, expandedMetadata, onToggleMetadata, onFollowToggle, ...actions
}: Props) {
  const metadata = post.post_metadata;
  const showMetadata = expandedMetadata && hasExpandableMetadata(metadata);

  return (
    <Panel as="article" id={`post-${post.id}`} className="rs-post rs-post-detail">
      <PostAuthor post={post} token={token} onFollowToggle={onFollowToggle} />
      <AiLabelBadge label={post.ai_label} />

      <PostCover key={post.id} warning={post.content_warning}>
        <p className="rs-words">{post.text}</p>

        {post.quoted_post && (
          <QuotedPostPreview quotedPost={post.quoted_post} full />
        )}

        {post.widget && <WidgetEmbed widget={post.widget} />}

        {post.image_url && (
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
        )}

        {post.video_url && (
          <video controls className="rs-media rs-video" width={800} height={450}>
            <source src={post.video_url} type="video/mp4" />
          </video>
        )}

        {post.audio_url && (
          <audio controls>
            <source src={post.audio_url} />
          </audio>
        )}

        <CommunityNote
          postId={post.id}
          note={post.community_note}
          canAddNote={Boolean(token) && !post.is_me}
        />
      </PostCover>

      {showMetadata && metadata && (
        <div className="rs-meta">
          {metadata.tags && (
            <div>
              <strong>Tags:</strong>{" "}
              {Array.isArray(metadata.tags) ? metadata.tags.join(", ") : metadata.tags}
            </div>
          )}
          {metadata.tagged_users && metadata.tagged_users.length > 0 && (
            <div><strong>Tagged:</strong> {metadata.tagged_users.join(", ")}</div>
          )}
          {metadata.location && (
            <div><strong>Location:</strong> {metadata.location}</div>
          )}
        </div>
      )}

      <PostActions
        {...postActionState(post)}
        {...actions}
        index={0}
        metadataExpanded={expandedMetadata}
        onToggleMetadata={onToggleMetadata}
      />
    </Panel>
  );
}
