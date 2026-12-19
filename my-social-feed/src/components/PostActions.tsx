"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import Link from "next/link";
import {
  sanitizeFilename,
  extensionFromUrl,
  downloadMedia,
  capturePostScreenshot,
} from "@/lib/postCapture";
import { Icon, type IconName } from "./softtouch/Icon";
import { IconCap } from "./softtouch/IconCap";
import { Surface } from "./softtouch/Surface";
import SlopModal from "./SlopModal";
import ReportModal from "./ReportModal";

type PostActionsProps = {
  postId: number;
  index: number;
  posterUsername: string;
  videoUrl?: string;
  audioUrl?: string;
  likedByMe?: boolean;
  repostedByMe?: boolean;
  savedByMe?: boolean;
  laughedByMe?: boolean;
  counts: {
    likes: number;
    reposts: number;
    shares: number;
    saves?: number;
    laughs?: number;
    replies?: number;
    quotes?: number;
    slop?: number;
  };
  hasMetadata: boolean;
  metadataExpanded: boolean;
  onToggleMetadata: (index: number) => void;
  onToggleLike: (postId: number) => void | Promise<void>;
  onRepost: (postId: number) => void | Promise<void>;
  onShare: (postId: number) => void | Promise<void>;
  onToggleSave: (postId: number) => Promise<boolean> | boolean;
  onToggleLaugh: (postId: number) => void | Promise<void>;
  captureElementId: string;
  onMarkSlop: (postId: number, reason: string) => Promise<void> | void;
  onReport: (postId: number, reason: string) => Promise<void> | void;
  onQuote?: (postId: number) => void;
  onToggleReplies?: (postId: number) => void;
  variant?: "full" | "compact";
  hideLike?: boolean;
  hideRepost?: boolean;
  hideSlop?: boolean;
  hideShare?: boolean;
  hideSave?: boolean;
  hideQuote?: boolean;
  hideReport?: boolean;
  hideLaugh?: boolean;
  hideCounts?: boolean;
  iconSize?: number;
};

type ActionProps = {
  icon: IconName;
  label: string;
  title?: string;
  count?: number;
  pressed?: boolean;
  id?: string;
  onClick: () => void;
};

function Action({ icon, label, title, count, pressed, id, onClick }: ActionProps) {
  return (
    <Surface
      as="button"
      type="button"
      surfaceRole="flat"
      className={`rs-action${id ? " share-button" : ""}`}
      id={id}
      title={title ?? label}
      aria-label={label}
      aria-pressed={pressed}
      pressed={pressed}
      onClick={onClick}
    >
      <IconCap accent={pressed}>
        <Icon name={icon} />
      </IconCap>
      {count !== undefined && <span className="rs-action-count">{count}</span>}
    </Surface>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="rs-action-group" role="group" aria-label={label}>
      <span aria-hidden="true">{label}</span>
      <div className="rs-action-keys">{children}</div>
    </div>
  );
}

export default function PostActions(props: PostActionsProps) {
  const {
    postId, index, posterUsername, videoUrl, audioUrl, counts,
    likedByMe, repostedByMe, savedByMe, laughedByMe,
    hasMetadata, metadataExpanded, onToggleMetadata,
    onToggleLike, onRepost, onShare, onToggleSave, onToggleLaugh,
    captureElementId, onMarkSlop, onReport, onQuote, onToggleReplies,
    variant = "full", iconSize, hideCounts,
    hideLike, hideRepost, hideSlop, hideShare, hideSave, hideQuote,
    hideReport, hideLaugh,
  } = props;
  const [slopOpen, setSlopOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const count = (value?: number) => hideCounts ? undefined : value ?? 0;
  const size = iconSize ?? (variant === "compact" ? 28 : 34);

  async function handleSaveClick() {
    const nowSaved = await onToggleSave(postId);
    if (savedByMe || !nowSaved) return;

    const media = videoUrl || audioUrl;
    if (media) {
      const extension = extensionFromUrl(media, videoUrl ? "mp4" : "mp3");
      downloadMedia(media, `post_${postId}_${sanitizeFilename(posterUsername)}.${extension}`);
    }
    await capturePostScreenshot(captureElementId, postId, posterUsername);
  }

  return (
    <>
      <div
        className="rs-actions"
        data-variant={variant}
        style={{ "--rs-icon-size": `${size}px` } as CSSProperties}
      >
        {(!hideLike || !hideLaugh || onToggleReplies) && (
          <Group label="Respond">
            {!hideLike && (
              <Action icon="like" label="Like" pressed={!!likedByMe}
                count={count(counts.likes)} onClick={() => onToggleLike(postId)} />
            )}
            {!hideLaugh && (
              <Action icon="laugh" label="Laugh" pressed={!!laughedByMe}
                count={count(counts.laughs)} onClick={() => onToggleLaugh(postId)} />
            )}
            {onToggleReplies && (
              <Action icon="chat" label="Replies" title="Show replies"
                count={count(counts.replies)} onClick={() => onToggleReplies(postId)} />
            )}
          </Group>
        )}

        {(!hideRepost || (!hideQuote && onQuote) || !hideShare) && (
          <Group label="Share">
            {!hideRepost && (
              <Action icon="repost" label="Repost" pressed={!!repostedByMe}
                count={count(counts.reposts)} onClick={() => onRepost(postId)} />
            )}
            {!hideQuote && onQuote && (
              <Action icon="quote" label="Quote" count={count(counts.quotes)}
                onClick={() => onQuote(postId)} />
            )}
            {!hideShare && (
              <>
                <Action icon="share" label="Share" id={`share-btn-${postId}`}
                  count={count(counts.shares)} onClick={() => onShare(postId)} />
                <Surface
                  as={Link}
                  href={`/groups?share=${postId}`}
                  surfaceRole="flat"
                  className="rs-action"
                  title="Send to a group chat"
                  aria-label="Send to a group chat"
                >
                  <IconCap><Icon name="people" /></IconCap>
                </Surface>
              </>
            )}
          </Group>
        )}

        {(!hideSave || hasMetadata) && (
          <Group label="Keep">
            {!hideSave && (
              <Action icon="save" label="Save" title="Save (and download media/screenshot)"
                pressed={!!savedByMe} count={count(counts.saves)} onClick={handleSaveClick} />
            )}
            {hasMetadata && (
              <Action icon="tag" label="Tag" title="Toggle metadata"
                pressed={metadataExpanded} onClick={() => onToggleMetadata(index)} />
            )}
          </Group>
        )}

        {(!hideSlop || !hideReport) && (
          <Group label="Moderate">
            {!hideSlop && (
              <Action icon="slop" label="Slop" title="Mark as Slop"
                count={count(counts.slop)} onClick={() => setSlopOpen(true)} />
            )}
            {!hideReport && (
              <Action icon="flag" label="Report" onClick={() => setReportOpen(true)} />
            )}
          </Group>
        )}
      </div>

      {slopOpen && (
        <SlopModal postId={postId} onSubmit={onMarkSlop} onClose={() => setSlopOpen(false)} />
      )}
      {reportOpen && (
        <ReportModal postId={postId} onSubmit={onReport} onClose={() => setReportOpen(false)} />
      )}
    </>
  );
}
