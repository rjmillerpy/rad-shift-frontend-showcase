"use client";

import Link from "next/link";
import { QuotedBrief } from "@/components/feedMode/BriefText";
import ImageGallery from "@/components/ImageGallery";
import WarningCover from "@/components/feedMode/WarningCover";
import WidgetEmbed from "@/components/WidgetEmbed";
import AiLabelBadge from "@/components/AiLabelBadge";
import CommunityNote from "@/components/CommunityNote";
import ResponseBar from "@/components/ResponseBar";
import { useReadingSettings } from "@/hooks/useReadingSettings";
import { DEFAULT_AVATAR } from "@/lib/config";
import { proxyIfNeeded } from "@/lib/utils";
import type { Post, ReactionResult } from "@/types/post";
import type { ReactionAction } from "../constants";
import { FEED_IMAGE_SIZES, srcSetFor } from "@/lib/imageVariants";
import styles from "./ForumPost.module.css";

type ForumPostProps = {
  post: Post;
  index: number;
  isOP: boolean;
  canInteract: boolean;
  isReplying: boolean;
  replyText: string;
  onReact: (
    postId: number,
    action: ReactionAction,
  ) => Promise<boolean> | boolean | void | Promise<void>;
  onToggleReply: (postId: number) => void;
  onReplyTextChange: (postId: number, text: string) => void;
  onSubmitReply: (postId: number) => void;
  onCancelReply: (postId: number) => void;
  onQuote: (postId: number) => void;
  onSlop: (postId: number) => void;
  onReactionChange?: (postId: number, result: ReactionResult) => void;
  onSaveForLater?: (postId: number) => void;
};

export default function ForumPost({
  post: p,
  index,
  isOP,
  canInteract,
  isReplying,
  replyText,
  onReact,
  onToggleReply,
  onReplyTextChange,
  onSubmitReply,
  onCancelReply,
  onQuote,
  onSlop,
  onReactionChange,
  onSaveForLater,
}: ForumPostProps) {
  const postedAt = new Date(p.unix_timestamp * 1000);
  const { readingView } = useReadingSettings();

  const legacy = [
    { action: "like", count: p.likes, active: p.liked_by_me },
    { action: "laugh", count: p.laughs, active: p.laughed_by_me },
    { action: "repost", count: p.reposts, active: p.reposted_by_me },
  ] as const;

  function requireSignIn(callback: () => void) {
    if (canInteract) callback();
    else window.location.assign("/login");
  }

  return (
    <article
      data-testid={`forum-post-${p.id}`}
      className={`${styles.post} ${index > 0 ? styles.reply : ""}`}
      data-post-surface="paper"
    >
      <header className={styles.author}>
        {!readingView && (
          <strong
            style={{
              minWidth: "3ch",
              fontVariantNumeric: "tabular-nums",
              flexShrink: 0,
            }}
          >
            #{index + 1}
          </strong>
        )}

        <img
          src={proxyIfNeeded(p.profile_picture_url || DEFAULT_AVATAR)}
          alt=""
          className={styles.avatar}
        />

        <Link
          className="keep-case"
          href={`/profile/${encodeURIComponent(p.username)}`}
        >
          {p.username}
        </Link>

        {/* The first post is the OP's by definition: the badge marks their replies. */}
        {isOP && index > 0 && !readingView && (
          <span className={`${styles.op} keep-case`}>OP</span>
        )}

        <time dateTime={postedAt.toISOString()}>
          {postedAt.toLocaleString(undefined, {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          })}
        </time>

        <Link className={styles.permalink} href={`/post/${p.id}`}>
          permalink
        </Link>
      </header>

      <AiLabelBadge label={p.ai_label} />

      <WarningCover post={p} background="#f8f6f0">
        <div className={`${styles.copy} keep-case`}>{p.text}</div>

        {p.image_urls && p.image_urls.length > 1 ? (
          <ImageGallery images={p.image_urls} variants={p.image_variants} />
        ) : p.image_url ? (
          <img
            src={p.image_url}
            srcSet={srcSetFor(p.image_variants, p.image_url)}
            sizes={FEED_IMAGE_SIZES}
            alt=""
            crossOrigin="anonymous"
            className={styles.media}
          />
        ) : null}

        {p.video_url && (
          <video
            src={p.video_url}
            controls
            playsInline
            preload="metadata"
            className={styles.media}
          />
        )}

        {p.audio_url && (
          <audio
            src={p.audio_url}
            controls
            preload="metadata"
            style={{ width: "100%", marginBottom: 8 }}
          />
        )}

        {p.widget && <WidgetEmbed widget={p.widget} />}

        {p.quoted_post && (
          <div className={styles.quote}>
            <strong>
              quoting <span className="keep-case">@{p.quoted_post.username}</span>
            </strong>
            <div><QuotedBrief quoted={p.quoted_post} /></div>
          </div>
        )}

        <CommunityNote
          postId={p.id}
          note={p.community_note}
          canAddNote={canInteract && !p.is_me}
        />

        <ResponseBar
          postId={p.id}
          signedIn={canInteract}
          isMe={p.is_me}
          reactions={p.reactions}
          myReaction={p.my_reaction}
          savedByMe={p.saved_by_me}
          saveCount={p.saves}
          showNotes={index === 0}
          onReactionChange={(result) => onReactionChange?.(p.id, result)}
          onSaveForLater={onSaveForLater}
          onToggleSave={async (postId) => {
            const saved = await onReact(postId, "save");
            return typeof saved === "boolean" ? saved : !p.saved_by_me;
          }}
          onReply={() => requireSignIn(() => onToggleReply(p.id))}
          replyExpanded={isReplying}
          replyTestId={`reply-btn-${p.id}`}
          saveTestId={`react-save-${p.id}`}
          reactTestId={`react-btn-${p.id}`}
          more={
            <>
              {legacy.map(({ action, count, active }) => (
                <button
                  key={action}
                  type="button"
                  className={styles.action}
                  data-testid={`react-${action}-${p.id}`}
                  aria-pressed={Boolean(active)}
                  onClick={() => requireSignIn(() => {
                    void onReact(p.id, action);
                  })}
                >
                  {action}
                  {!readingView && count > 0 && <span> {count}</span>}
                </button>
              ))}

              <button
                type="button"
                className={styles.action}
                data-testid={`quote-btn-${p.id}`}
                onClick={() => onQuote(p.id)}
              >
                quote
              </button>

              <button
                type="button"
                className={styles.action}
                data-testid={`slop-btn-${p.id}`}
                onClick={() => onSlop(p.id)}
                disabled={!canInteract}
              >
                slop
              </button>
            </>
          }
        />
      </WarningCover>

      {isReplying && canInteract && (
        <div data-testid={`reply-box-${p.id}`} className={styles.replyBox}>
          <label htmlFor={`reply-text-${p.id}`}>reply</label>

          <textarea
            id={`reply-text-${p.id}`}
            data-testid={`reply-input-${p.id}`}
            className="keep-case"
            value={replyText}
            onChange={(event) => onReplyTextChange(p.id, event.target.value)}
            placeholder="write your reply..."
            autoFocus
          />

          <div className={styles.buttons}>
            <button
              type="button"
              className={styles.action}
              data-testid={`reply-submit-${p.id}`}
              onClick={() => onSubmitReply(p.id)}
            >
              post reply
            </button>
            <button
              type="button"
              className={styles.action}
              onClick={() => onCancelReply(p.id)}
            >
              cancel
            </button>
          </div>
        </div>
      )}
    </article>
  );
}
