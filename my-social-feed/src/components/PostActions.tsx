"use client";

import { useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import api from "@/lib/api";
import {
  sanitizeFilename,
  extensionFromUrl,
  downloadMedia,
  capturePostScreenshot,
} from "@/lib/postCapture";
import { useReadingSettings } from "@/hooks/useReadingSettings";
import type {
  ReactionCounts,
  ReactionKind,
  ReactionResult,
} from "@/types/post";
import { Icon, type IconName } from "./softtouch/Icon";
import { IconCap } from "./softtouch/IconCap";
import { Surface } from "./softtouch/Surface";
import SlopModal from "./SlopModal";
import ReportModal from "./ReportModal";
import ResponseBar from "./ResponseBar";
import ReadTogether from "./learning/ReadTogether";
import styles from "./ResponseBar.module.css";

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
  isMe?: boolean;
  signedIn?: boolean;
  reactions?: ReactionCounts;
  myReaction?: ReactionKind | null;
  showReactionNotes?: boolean;
  onReactionChange?: (result: ReactionResult) => void;
  onSaveForLater?: (postId: number) => void;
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
  testId,
  disabled,
}: ActionProps) {
  return (
    <Surface
      as="button"
      type="button"
      surfaceRole="flat"
      style={{ minWidth: 44, minHeight: 44 }}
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
      <span className="rs-action-caption">{label.toLowerCase()}</span>
      {count !== undefined && count > 0 && (
        <span className="rs-action-count">{count}</span>
      )}
    </Surface>
  );
}

type SaveState = {
  saved: boolean;
  count?: number;
};

function changeSaved(previous: SaveState, saved: boolean): SaveState {
  if (previous.saved === saved) return previous;

  return {
    saved,
    count: previous.count === undefined
      ? undefined
      : Math.max(0, previous.count + (saved ? 1 : -1)),
  };
}

export default function PostActions(props: PostActionsProps) {
  return <PostActionsInstance key={props.postId} {...props} />;
}

function PostActionsInstance(props: PostActionsProps) {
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
    downloadOnSave = true,
    onOpenReport,
    linkTarget,
    isMe,
    signedIn,
    reactions,
    myReaction,
    showReactionNotes,
    onReactionChange,
    onSaveForLater,
  } = props;

  const { readingView } = useReadingSettings();
  const [slopOpen, setSlopOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const tileDialog = useRef<HTMLDialogElement>(null);
  const tileTrigger = useRef<HTMLButtonElement>(null);

  const parentSaved = Boolean(savedByMe);
  const parentCount = counts.saves;

  const [parentSnapshot, setParentSnapshot] = useState<SaveState>({
    saved: parentSaved,
    count: parentCount,
  });

  const [saveState, setSaveState] = useState<SaveState>({
    saved: parentSaved,
    count: parentCount,
  });

  // Adopt actual changes from the parent while preserving a local save
  // across unrelated rerenders of pages that don't update their post list.
  if (
    parentSnapshot.saved !== parentSaved ||
    parentSnapshot.count !== parentCount
  ) {
    setParentSnapshot({
      saved: parentSaved,
      count: parentCount,
    });

    setSaveState((previous) => ({
      saved: parentSnapshot.saved !== parentSaved
        ? parentSaved
        : previous.saved,
      count: parentSnapshot.count !== parentCount
        ? parentCount
        : previous.count,
    }));
  }

  const expanded = variant === "full" || variant === "expanded";
  const compact = variant === "compact";
  const quiet = Boolean(hideCounts) || readingView;

  function count(value?: number) {
    return !quiet && value !== undefined && value > 0
      ? value
      : undefined;
  }

  const testId = (name: string) =>
    actionTestIdPrefix ? `${actionTestIdPrefix}-${name}` : undefined;

  const size = iconSize ?? (expanded ? 34 : compact ? 28 : 30);
  const actionStyle = { "--rs-icon-size": `${size}px` } as CSSProperties;

  async function handleSaveClick(id: number) {
    const previous = saveState;
    const optimistic = changeSaved(previous, !previous.saved);

    setSaveState(optimistic);

    let nowSaved: boolean;

    try {
      nowSaved = await onToggleSave(id);
    } catch (error) {
      setSaveState(previous);
      throw error;
    }

    // The existing toggle returns the confirmed saved state. A successful
    // unsave therefore returns false.
    setSaveState((current) => changeSaved(current, nowSaved));

    if (!downloadOnSave || !nowSaved) return nowSaved;

    const media = videoUrl || audioUrl;

    try {
      if (media) {
        const extension = extensionFromUrl(media, videoUrl ? "mp4" : "mp3");

        downloadMedia(
          media,
          `post_${id}_${sanitizeFilename(posterUsername)}.${extension}`,
        );
      }

      await capturePostScreenshot(captureElementId, id, posterUsername);
    } catch (error) {
      // The server save has already succeeded.
      console.error("Post download failed", error);
    }

    return nowSaved;
  }

  async function handleSaveForLater(id: number) {
    const previous = saveState;

    setSaveState(changeSaved(previous, true));

    try {
      const { data } = await api.put<{
        saved?: boolean;
        saves?: number;
      }>(`/posts/save/${id}/later`);

      if (data?.saved === false) {
        throw new Error("Save for later was not confirmed");
      }

      setSaveState((current) => {
        const confirmed = changeSaved(current, true);

        return typeof data?.saves === "number"
          ? { ...confirmed, count: data.saves }
          : confirmed;
      });
    } catch (error) {
      setSaveState(previous);
      throw error;
    }
  }

  function closeTile() {
    if (tileDialog.current?.open) {
      tileDialog.current.close();
    }
  }

  const hasMore = Boolean(
    !hideReport ||
    !hideLike ||
    !hideLaugh ||
    !hideRepost ||
    !hideShare ||
    (!hideQuote && onQuote) ||
    hasMetadata ||
    !hideSlop,
  );

  const more = hasMore ? (
    <div
      className="rs-actions"
      data-variant="menu"
      style={actionStyle}
    >
      {!hideReport && (
        <Action
          icon="flag"
          label="Report"
          testId={testId("report")}
          onClick={() => {
            closeTile();
            if (onOpenReport) onOpenReport();
            else setReportOpen(true);
          }}
        />
      )}

      {!hideLike && (
        <Action
          icon="like"
          label="Like"
          pressed={Boolean(likedByMe)}
          count={count(counts.likes)}
          testId={testId("like")}
          disabled={busy}
          onClick={() => onToggleLike(postId)}
        />
      )}

      {!hideLaugh && (
        <Action
          icon="laugh"
          label="Laugh"
          pressed={Boolean(laughedByMe)}
          count={count(counts.laughs)}
          testId={testId("laugh")}
          disabled={busy}
          onClick={() => onToggleLaugh(postId)}
        />
      )}

      {!hideRepost && (
        <Action
          icon="repost"
          label="Repost"
          pressed={Boolean(repostedByMe)}
          count={count(counts.reposts)}
          testId={testId("repost")}
          disabled={busy}
          onClick={() => onRepost(postId)}
        />
      )}

      {!hideQuote && onQuote && (
        <Action
          icon="quote"
          label="Quote"
          count={count(counts.quotes)}
          onClick={() => onQuote(postId)}
        />
      )}

      {!hideShare && (
        <>
          <Action
            icon="share"
            label="Share"
            id={`share-btn-${postId}`}
            count={count(counts.shares)}
            disabled={busy}
            onClick={() => onShare(postId)}
          />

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
            <span className="rs-action-caption">send to a group chat</span>
          </Surface>
        </>
      )}

      {hasMetadata && (
        <Action
          icon="tag"
          label="Tag"
          title="Toggle metadata"
          pressed={metadataExpanded}
          onClick={() => onToggleMetadata(index)}
        />
      )}

      {!hideSlop && (
        <Action
          icon="slop"
          label="Slop"
          title="Mark as Slop"
          count={count(counts.slop)}
          onClick={() => {
            closeTile();
            setSlopOpen(true);
          }}
        />
      )}

      <Surface
        as={Link}
        href={`/calls?post=${postId}`}
        surfaceRole="flat"
        style={{ minWidth: 44, minHeight: 44 }}
        className="rs-action"
        title="make a call"
        aria-label="make a call"
        data-testid={testId("make-call")}
        onClick={closeTile}
      >
        <IconCap>
          <Icon name="ledger" />
        </IconCap>
        <span className="rs-action-caption">make a call</span>
      </Surface>
      <ReadTogether postId={postId} signedIn={signedIn} />
    </div>
  ) : undefined;

  const toolbar = (
    <ResponseBar
      postId={postId}
      isMe={isMe}
      signedIn={signedIn}
      reactions={reactions}
      myReaction={myReaction}
      savedByMe={saveState.saved}
      onToggleSave={handleSaveClick}
      saveForLater={handleSaveForLater}
      onSaveForLater={onSaveForLater}
      onReactionChange={onReactionChange}
      onReply={onToggleReplies}
      replyHref={
        !onToggleReplies && !expanded ? `/post/${postId}` : undefined
      }
      replyCount={count(counts.replies)}
      saveCount={count(saveState.count)}
      saveTestId={testId("save")}
      reactTestId={testId("react")}
      hideSave={hideSave}
      hideCounts={quiet}
      showNotes={showReactionNotes}
      busy={busy}
      more={more}
      linkTarget={linkTarget}
      saveTitle={
        downloadOnSave ? "Save (and download media/screenshot)" : "Save"
      }
    />
  );

  return (
    <>
      {tile ? (
        <>
          <button
            ref={tileTrigger}
            type="button"
            className="rs-action"
            aria-haspopup="dialog"
            aria-label={`more actions for @${posterUsername}`}
            style={{ minWidth: 44, minHeight: 44 }}
            onClick={() => tileDialog.current?.showModal()}
          >
            more
          </button>

          <dialog
            ref={tileDialog}
            className={styles.tileDialog}
            aria-label={`post actions for @${posterUsername}`}
            onClose={() => tileTrigger.current?.focus()}
          >
            {toolbar}
            <button
              type="button"
              style={{ minHeight: 44, minWidth: 44, marginTop: 16 }}
              onClick={closeTile}
            >
              close
            </button>
          </dialog>
        </>
      ) : toolbar}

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
