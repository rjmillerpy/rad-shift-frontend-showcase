"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import SafePost from "@/components/feedMode/SafePost";
import AudioPlayer from "@/components/AudioPlayer";
import VideoPlayer from "@/components/VideoPlayer";
import LinkCard from "@/components/LinkCard";
import PostSourceBadge from "@/components/PostSourceBadge";
import QuotedPostPreview from "@/components/QuotedPostPreview";
import { usePostInteractions } from "@/hooks/usePostInteractions";
import { proxyIfNeeded } from "@/lib/utils";
import type { Post } from "@/types/post";
import type { AmblePost } from "../data/schema";
import { toFeedPost } from "../systems/feedSlots";
import EngagementBar, { useRemovedPosts } from "./EngagementBar";

const ImageGallery = dynamic(() => import("@/components/ImageGallery"), {
  ssr: false,
});

type Props = {
  post: AmblePost;
  expanded: boolean;
  evidence?: boolean;
};

function formatTimestamp(seconds: number): string {
  return new Date(seconds * 1000).toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function safeDocumentUrl(value: string): string | null {
  try {
    const url = new URL(value, window.location.origin);

    return url.protocol === "https:" || url.protocol === "http:"
      ? url.href
      : null;
  } catch {
    return null;
  }
}

function Media({ post }: { post: Post }) {
  const images = post.image_urls?.length
    ? post.image_urls
    : post.image_url
      ? [post.image_url]
      : [];

  const [imageFailed, setImageFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  return (
    <>
      {images.length > 1 ? (
        <div className="amble-reader-gallery">
          <ImageGallery images={images} variants={post.image_variants} />
        </div>
      ) : images.length === 1 && (
        imageFailed ? (
          <div role="alert" className="amble-reader-error">
            The image couldn’t be loaded.{" "}
            <button
              type="button"
              onClick={() => {
                setAttempt((value) => value + 1);
                setImageFailed(false);
              }}
            >
              Retry
            </button>
          </div>
        ) : (
          <img
            key={attempt}
            className="amble-reader-image"
            src={proxyIfNeeded(images[0])}
            alt="Post image"
            loading="lazy"
            onError={() => setImageFailed(true)}
          />
        )
      )}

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

      {post.document_urls?.map((documentUrl, index) => {
        const href = safeDocumentUrl(documentUrl);
        if (!href) return null;

        return (
          <a
            key={`${documentUrl}-${index}`}
            className="amble-reader-document"
            href={href}
            target="_blank"
            rel="noopener noreferrer nofollow"
          >
            Open attachment {index + 1} ↗
          </a>
        );
      })}
    </>
  );
}

export default function ReaderPost({
  post,
  expanded,
  evidence = false,
}: Props) {
  const current = toFeedPost(post);
  const [, setPosts] = useState<Post[]>(() => [current]);
  const interactions = usePostInteractions(setPosts);
  const removed = useRemovedPosts();

  const source = current.post_metadata?.source;
  const linkCard = current.post_metadata?.link_card;
  const original = `/post/${current.id}`;
  const date = new Date(current.unix_timestamp * 1000);

  if (removed.has(post.id)) {
    return (
      <p role="status" className="amble-reader-confirmation">
        Report submitted. This post has been hidden.
      </p>
    );
  }

  return (
    <article
      className="amble-reader-post"
      data-post-surface="paper"
      id={`amble-post-${current.id}`}
      aria-label={evidence ? "Case evidence" : `Post by @${current.username}`}
    >
      {!evidence && (
        <header className="amble-reader-byline">
          <a
            className="keep-case"
            data-testid="amble-dialogue-speaker"
            href={`/profile/${encodeURIComponent(current.username)}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            @{current.username}
          </a>

          <time
            data-testid="amble-dialogue-post-timestamp"
            dateTime={Number.isNaN(date.getTime()) ? undefined : date.toISOString()}
          >
            {formatTimestamp(current.unix_timestamp)}
          </time>
        </header>
      )}

      <SafePost
        post={current}
        index={0}
        interactions={interactions}
        variant="standard"
        hideActions
        coverBackground="#f2eee2"
      >
        {source && !linkCard && <PostSourceBadge source={source} />}

        {linkCard ? (
          <div data-testid="amble-dialogue-post-text">
            <LinkCard
              linkCard={linkCard}
              source={source}
              bodyText={current.text}
            />
          </div>
        ) : (
          <p
            className="amble-reader-words keep-case"
            data-testid="amble-dialogue-post-text"
          >
            {current.text}
          </p>
        )}

        <QuotedPostPreview
          quotedPost={current.quoted_post}
          unavailable={current.quote_unavailable}
        />

        <Media post={current} />
      </SafePost>

      {!evidence && expanded && (
        <nav
          className="amble-reader-links"
          aria-label="Post and conversation"
        >
          <a href={original} target="_blank" rel="noopener noreferrer">
            Open original post ↗
          </a>

          <a href={original} target="_blank" rel="noopener noreferrer">
            View conversation
            {current.replies_count !== undefined
              ? ` (${current.replies_count})`
              : ""}
            {" ↗"}
          </a>
        </nav>
      )}

      <EngagementBar
        post={post}
        expanded={expanded || evidence}
        evidence={evidence}
      />
    </article>
  );
}
