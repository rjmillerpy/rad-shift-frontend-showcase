"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import PostActions from "@/components/PostActions";
import PostMetadataExpansion from "@/components/PostMetadataExpansion";
import { postActionState } from "@/components/postActionState";
import { Panel } from "@/components/softtouch/Panel";
import { Well } from "@/components/softtouch/Well";
import { Icon } from "@/components/softtouch/Icon";
import SocialButton from "@/components/social/SocialButton";
import PostCover from "@/components/social/PostCover";
import PostHistory from "@/components/social/PostHistory";
import EditablePostText from "@/components/social/EditablePostText";
import usePostChanges, { type PostChanges } from "@/components/social/usePostChanges";
import QuotedPostPreview from "@/components/QuotedPostPreview";
import AiLabelBadge from "@/components/AiLabelBadge";
import AutomatedBadge from "@/components/AutomatedBadge";
import ReplyExtras from "@/components/replyExtras/ReplyExtras";
import ReplySourceCard, {
  ReplyIntentText,
} from "@/components/replyExtras/ReplySourceCard";
import {
  appendReplyExtras,
  replyErrorMessage,
  type ReplyExtrasValue,
} from "@/components/replyExtras/replyExtras";
import styles from "@/components/replyExtras/ReplyExtras.module.css";
import api from "@/lib/api";
import type { Post } from "@/types/post";

type ReplyThreadProps = {
  parentId: number;
  changes?: PostChanges;
  token: string | null;
  openReplies: Record<number, boolean>;
  repliesByPost: Record<number, Post[]>;
  onToggleReplies: (postId: number) => void;
  onFetchReplies: (postId: number) => Promise<void>;
  onToggleLike: (postId: number) => void | Promise<void>;
  onRepost: (postId: number) => void | Promise<void>;
  onShare: (postId: number) => void | Promise<void>;
  onToggleSave: (postId: number) => Promise<boolean> | boolean;
  onToggleLaugh: (postId: number) => void | Promise<void>;
  onMarkSlop: (postId: number, reason: string) => Promise<void> | void;
  onReport: (postId: number, reason: string) => Promise<void> | void;
  onQuote: (postId: number) => void;
  depth?: number;
  parentUsername?: string;
  parentText?: string;
  parentContentWarning?: string | null;
};

type ReplyInputProps = Pick<ReplyThreadProps, "token" | "onFetchReplies"> & {
  replyToId: number;
  parentText?: string;
  parentUsername?: string;
  nested?: boolean;
  onSent?: () => void;
};

function ReplyInput({
  token,
  onFetchReplies,
  replyToId,
  parentText,
  parentUsername,
  nested,
  onSent,
}: ReplyInputProps) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [extras, setExtras] = useState<ReplyExtrasValue>({});
  const [resetKey, setResetKey] = useState(0);

  async function send() {
    if (!token && !localStorage.getItem("token")) {
      router.push("/login");
      return;
    }

    if (!text.trim() || busy) return;

    const data = new FormData();
    data.append("text", text.trim());
    data.append("post_metadata", "{}");
    data.append("is_draft", "false");
    data.append("is_reply", "true");
    data.append("parent_post_id", String(replyToId));
    appendReplyExtras(data, extras);

    setBusy(true);
    setError("");

    try {
      await api.post("/posts/add", data);

      setText("");
      setExtras({});
      setResetKey((current) => current + 1);

      try {
        await onFetchReplies(replyToId);
      } catch (cause) {
        console.error("Error refreshing replies:", cause);
      }

      onSent?.();
    } catch (cause) {
      console.error("Error sending reply:", cause);
      setError(replyErrorMessage(
        cause,
        "Couldn't send your reply. Please try again.",
      ));
    } finally {
      setBusy(false);
    }
  }

  const placeholder = nested ? "Reply to this reply..." : "Write a reply...";

  return (
    <form
      className={`rs-reply-form ${styles.composer}`}
      style={{ display: "block" }}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      <label
        className={styles.replyLabel}
        htmlFor={`thread-reply-${replyToId}`}
      >
        your reply
      </label>

      <Well
        as="textarea"
        id={`thread-reply-${replyToId}`}
        className={`${styles.replyText} keep-case`}
        aria-label={placeholder}
        placeholder={placeholder}
        value={text}
        rows={3}
        onChange={(event) => setText(event.target.value)}
        disabled={busy}
        autoFocus={nested}
      />

      <ReplyExtras
        key={resetKey}
        value={extras}
        onChange={(next) => {
          setExtras(next);
          setError("");
        }}
        parentText={parentText}
        parentUsername={parentUsername}
        disabled={busy}
      />

      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}

      <div className={styles.submit}>
        <SocialButton type="submit" disabled={busy} aria-busy={busy}>
          Reply
        </SocialButton>
      </div>
    </form>
  );
}

export default function ReplyThread(props: ReplyThreadProps) {
  const {
    parentId, token, openReplies, repliesByPost, onToggleReplies,
    onFetchReplies, depth = 0, parentUsername, parentText,
    parentContentWarning, changes: sharedChanges, ...actions
  } = props;

  const router = useRouter();
  const local = usePostChanges();
  const changes = sharedChanges ?? local.controls;
  const [metadata, setMetadata] = useState<Record<number, boolean>>({});
  const [writing, setWriting] = useState<Record<number, boolean>>({});

  function toggleComposer(postId: number) {
    if (!token) {
      router.push("/login");
      return;
    }

    setWriting((previous) => ({
      ...previous,
      [postId]: !previous[postId],
    }));
  }

  if (!openReplies[parentId]) return null;
  const replies = changes.list(repliesByPost[parentId] ?? []);

  return (
    <div className="rs-thread" data-level={depth >= 3 ? "deep" : depth}>
      {!sharedChanges && local.status}

      {depth === 0 && replies.length === 0 && (
        <p className="rs-thread-empty">No replies yet.</p>
      )}

      {replies.map((reply) => {
        const open = Boolean(openReplies[reply.id]);
        const expanded = Boolean(metadata[reply.id]);
        const composing = Boolean(writing[reply.id]);
        const children = repliesByPost[reply.id];
        const visibleChildren = children === undefined
          ? undefined
          : changes.list(children);

        const mayHaveReplies =
          visibleChildren === undefined || visibleChildren.length > 0;

        return (
          <div className="rs-reply-unit" key={reply.id}>
            <Panel as="article" className="rs-reply" id={`post-${reply.id}`}>
              <div className="rs-reply-author">
                <Icon name="reply" />
                <strong className="keep-case">@{reply.username}</strong>
                {parentUsername && (
                  <span>
                    in reply to{" "}
                    <span className="keep-case">@{parentUsername}</span>
                  </span>
                )}
              </div>

              {reply.reply_intent ? (
                <div className={styles.history}>
                  <PostHistory post={reply} />
                  <ReplyIntentText intent={reply.reply_intent} />
                </div>
              ) : (
                <PostHistory post={reply} />
              )}

              <AiLabelBadge label={reply.ai_label} />
              <AutomatedBadge automated={reply.automated} />

              <PostCover warning={reply.content_warning}>
                <EditablePostText
                  post={{
                    ...reply,
                    parent_post_id: reply.parent_post_id ?? parentId,
                  }}
                  token={token}
                  changes={changes}
                  subject="reply"
                >
                  <p className="rs-words keep-case">{reply.text}</p>
                </EditablePostText>

                <ReplySourceCard
                  source={reply.reply_source}
                  parentUsername={parentUsername}
                />

                <QuotedPostPreview
                  quotedPost={reply.quoted_post}
                  unavailable={reply.quote_unavailable}
                />
              </PostCover>

              {expanded && reply.post_metadata && (
                <div className="rs-meta">
                  <PostMetadataExpansion metadata={reply.post_metadata} />
                </div>
              )}

              <PostActions
                {...postActionState(visibleChildren === undefined
                  ? reply
                  : { ...reply, replies_count: visibleChildren.length })}
                {...actions}
                index={reply.id}
                metadataExpanded={expanded}
                onToggleMetadata={() => setMetadata((previous) => ({
                  ...previous,
                  [reply.id]: !previous[reply.id],
                }))}
                onToggleReplies={() => toggleComposer(reply.id)}
                variant="compact"
                iconSize={28}
              />

              {(mayHaveReplies || (token && composing)) && (
                <div className="rs-row">
                  {mayHaveReplies && (
                    <SocialButton
                      treatment="flat"
                      className="rs-quiet"
                      aria-expanded={open}
                      onClick={() => onToggleReplies(reply.id)}
                    >
                      {open ? "Hide replies" : "View replies"}
                    </SocialButton>
                  )}

                  {token && composing && (
                    <SocialButton
                      treatment="flat"
                      className="rs-quiet"
                      onClick={() => toggleComposer(reply.id)}
                    >
                      Cancel
                    </SocialButton>
                  )}
                </div>
              )}

              {token && composing && (
                <ReplyInput
                  token={token}
                  replyToId={reply.id}
                  parentText={
                    reply.content_warning ? undefined : reply.text
                  }
                  parentUsername={reply.username}
                  onFetchReplies={onFetchReplies}
                  nested
                  onSent={() => {
                    setWriting((previous) => ({
                      ...previous,
                      [reply.id]: false,
                    }));

                    if (!open) onToggleReplies(reply.id);
                  }}
                />
              )}
            </Panel>

            <ReplyThread
              {...props}
              changes={changes}
              parentId={reply.id}
              parentUsername={reply.username}
              parentText={reply.text}
              parentContentWarning={reply.content_warning}
              depth={depth + 1}
            />
          </div>
        );
      })}

      {depth === 0 && token && (
        <ReplyInput
          key={parentId}
          token={token}
          replyToId={parentId}
          parentText={parentContentWarning ? undefined : parentText}
          parentUsername={parentUsername}
          onFetchReplies={onFetchReplies}
        />
      )}
    </div>
  );
}
