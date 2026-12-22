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
import MoreMenu from "./MoreMenu";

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
  variant?: "full" | "expanded" | "standard" | "compact";
  /** A single disclosure for clipped tiles that cannot contain a toolbar. */
  tile?: boolean;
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

  /** Optional integration points for a reader inside another modal. */
  actionTestIdPrefix?: string;
  busy?: boolean;
  showZeroCounts?: boolean;
  downloadOnSave?: boolean;
  onOpenReport?: () => void;
  linkTarget?: "_blank" | "_self";
};

type ActionProps = {
  icon: IconName;
  label: string;
  title?: string;
  count?: number;
  pressed?: boolean;
  id?: string;
  onClick: () => void;
  caption?: boolean;
  testId?: string;
  disabled?: boolean;
};

function Action({
  icon,
  label,
  title,
  count,
  pressed,
  id,
  onClick,
  caption,
  testId,
  disabled,
}: ActionProps) {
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
      data-testid={testId}
      disabled={disabled}
      onClick={onClick}
    >
      <IconCap accent={pressed}>
        <Icon name={icon} />
      </IconCap>

      {caption && <span className="rs-action-caption">{label}</span>}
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
    postId,
    index,
    posterUsername,
    videoUrl,
    audioUrl,
    counts,
    likedByMe,
    repostedByMe,
    savedByMe,
    laughedByMe,
    hasMetadata,
    metadataExpanded,
    onToggleMetadata,
    onToggleLike,
    onRepost,
    onShare,
    onToggleSave,
    onToggleLaugh,
    captureElementId,
    onMarkSlop,
    onReport,
    onQuote,
    onToggleReplies,
    variant = "expanded",
    iconSize,
    hideCounts,
    tile = false,
    hideLike,
    hideRepost,
    hideSlop,
    hideShare,
    hideSave,
    hideQuote,
    hideReport,
    hideLaugh,
    actionTestIdPrefix,
    busy = false,
    showZeroCounts = false,
    downloadOnSave = true,
    onOpenReport,
    linkTarget,
  } = props;

  const [slopOpen, setSlopOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);

  const expanded = variant === "full" || variant === "expanded";
  const compact = variant === "compact";

  const count = (value?: number) => {
    if (hideCounts) return undefined;
    if (!expanded && !showZeroCounts && !value) return undefined;
    if (showZeroCounts && value === undefined) return undefined;
    return value ?? 0;
  };

  const testId = (name: string) =>
    actionTestIdPrefix ? `${actionTestIdPrefix}-${name}` : undefined;

  const size = iconSize ?? (expanded ? 34 : compact ? 28 : 30);
  const actionStyle = { "--rs-icon-size": `${size}px` } as CSSProperties;

  async function handleSaveClick() {
    const nowSaved = await onToggleSave(postId);

    if (!downloadOnSave || savedByMe || !nowSaved) return;

    const media = videoUrl || audioUrl;

    if (media) {
      const extension = extensionFromUrl(media, videoUrl ? "mp4" : "mp3");

      downloadMedia(
        media,
        `post_${postId}_${sanitizeFilename(posterUsername)}.${extension}`,
      );
    }

    await capturePostScreenshot(captureElementId, postId, posterUsername);
  }

  const like = !hideLike && (
    <Action
      icon="like"
      label="Like"
      pressed={!!likedByMe}
      caption={tile}
      count={count(counts.likes)}
      testId={testId("like")}
      disabled={busy}
      onClick={() => onToggleLike(postId)}
    />
  );

  const laugh = !hideLaugh && (
    <Action
      icon="laugh"
      label="Laugh"
      pressed={!!laughedByMe}
      caption={!expanded}
      count={count(counts.laughs)}
      testId={testId("laugh")}
      disabled={busy}
      onClick={() => onToggleLaugh(postId)}
    />
  );

  const replies = onToggleReplies ? (
    <Action
      icon="chat"
      label="Replies"
      title="Show replies"
      caption={tile}
      count={count(counts.replies)}
      onClick={() => onToggleReplies(postId)}
    />
  ) : !expanded ? (
    <Surface
      as={Link}
      href={`/post/${postId}`}
      surfaceRole="flat"
      className="rs-action"
      title="Show replies"
      aria-label="Replies"
      target={linkTarget}
      rel={linkTarget === "_blank" ? "noopener noreferrer" : undefined}
    >
      <IconCap><Icon name="chat" /></IconCap>
      {tile && <span className="rs-action-caption">Replies</span>}

      {count(counts.replies) !== undefined && (
        <span className="rs-action-count">{count(counts.replies)}</span>
      )}
    </Surface>
  ) : null;

  const repost = !hideRepost && (
    <Action
      icon="repost"
      label="Repost"
      pressed={!!repostedByMe}
      caption={compact}
      count={count(counts.reposts)}
      testId={testId("repost")}
      disabled={busy}
      onClick={() => onRepost(postId)}
    />
  );

  const quote = !hideQuote && onQuote && (
    <Action
      icon="quote"
      label="Quote"
      count={count(counts.quotes)}
      caption={!expanded}
      onClick={() => onQuote(postId)}
    />
  );

  const share = !hideShare && (
    <Action
      icon="share"
      label="Share"
      id={`share-btn-${postId}`}
      caption={compact}
      count={count(counts.shares)}
      disabled={busy}
      onClick={() => onShare(postId)}
    />
  );

  const send = !hideShare && (
    <Surface
      as={Link}
      href={`/groups?share=${postId}`}
      surfaceRole="flat"
      className="rs-action"
      title="Send to a group chat"
      aria-label="Send to a group chat"
      target={linkTarget}
      rel={linkTarget === "_blank" ? "noopener noreferrer" : undefined}
    >
      <IconCap><Icon name="people" /></IconCap>

      {!expanded && (
        <span className="rs-action-caption">Send to a group chat</span>
      )}
    </Surface>
  );

  const save = !hideSave && (
    <Action
      icon="save"
      label="Save"
      title={downloadOnSave ? "Save (and download media/screenshot)" : "Save"}
      pressed={!!savedByMe}
      count={count(counts.saves)}
      caption={tile}
      testId={testId("save")}
      disabled={busy}
      onClick={handleSaveClick}
    />
  );

  const tag = hasMetadata && (
    <Action
      icon="tag"
      label="Tag"
      title="Toggle metadata"
      caption={!expanded}
      pressed={metadataExpanded}
      onClick={() => onToggleMetadata(index)}
    />
  );

  const slop = !hideSlop && (
    <Action
      icon="slop"
      label="Slop"
      title="Mark as Slop"
      caption={!expanded}
      count={count(counts.slop)}
      onClick={() => setSlopOpen(true)}
    />
  );

  const report = !hideReport && (
    <Action
      icon="flag"
      label="Report"
      caption={!expanded}
      testId={testId("report")}
      onClick={() => {
        if (onOpenReport) onOpenReport();
        else setReportOpen(true);
      }}
    />
  );

  const overflow = (
    <div className="rs-actions" data-variant="menu">
      {report}
      {tile && like}
      {tile && replies}
      {tile && save}
      {laugh}
      {compact && repost}
      {compact && share}
      {quote}
      {send}
      {tag}
      {slop}
    </div>
  );

  const hasOverflow = Boolean(
    report || laugh || quote || send || tag || slop ||
    (compact && (repost || share)),
  );

  return (
    <>
      {tile ? (
        <MoreMenu label={`More actions for @${posterUsername}`}>
          {overflow}
        </MoreMenu>
      ) : expanded ? (
        <div className="rs-actions" data-variant={variant} style={actionStyle}>
          {(like || laugh || replies) && (
            <Group label="Respond">
              {like}{laugh}{replies}
            </Group>
          )}

          {(repost || quote || share) && (
            <Group label="Share">
              {repost}{quote}{share}{send}
            </Group>
          )}

          {(save || tag) && (
            <Group label="Keep">
              {save}{tag}
            </Group>
          )}

          {(slop || report) && (
            <Group label="Moderate">
              {slop}{report}
            </Group>
          )}
        </div>
      ) : (
        <div className="rs-actions" data-variant={variant} style={actionStyle}>
          {like}
          {replies}
          {!compact && repost}
          {!compact && share}
          {save}
          {hasOverflow && <MoreMenu key={postId}>{overflow}</MoreMenu>}
        </div>
      )}

      {slopOpen && (
        <SlopModal
          postId={postId}
          onSubmit={onMarkSlop}
          onClose={() => setSlopOpen(false)}
        />
      )}

      {reportOpen && (
        <ReportModal
          postId={postId}
          onSubmit={onReport}
          onClose={() => setReportOpen(false)}
        />
      )}
    </>
  );
}
