"use client";

import { briefText } from "@/components/feedMode/postSafety";
import { BriefText } from "@/components/feedMode/BriefText";
import { useState, useEffect, useCallback, useRef } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import FloatingButtons from "@/components/FloatingButtons";
import SlopModal from "@/components/SlopModal";
import api from "@/lib/api";
import { normalizePost, normalizePosts } from "@/lib/postUtils";
import { useAuth } from "@/hooks/useAuth";
import { useReadingSettings } from "@/hooks/useReadingSettings";
import type { Post, ReactionResult } from "@/types/post";
import {
  appendReplyExtras,
  replyErrorMessage,
  type ReplyExtrasValue,
} from "@/components/replyExtras/replyExtras";
import {
  BREADCRUMB_PREVIEW_CHARS,
  type ReactionAction,
  THREAD_TITLE_PREVIEW_CHARS,
} from "../constants";
import ForumPost from "./ForumPost";

function truncate(text: string, cap: number): string {
  return text.length > cap ? text.slice(0, cap) + "…" : text;
}

function applyReaction(
  post: Post,
  targetId: number,
  action: ReactionAction,
  data: Record<string, unknown>,
): Post {
  if (post.id !== targetId) return post;

  switch (action) {
    case "like":
      return {
        ...post,
        likes: data.likes as number,
        liked_by_me: data.action === "liked",
      };
    case "laugh":
      return {
        ...post,
        laughs: data.laughs as number,
        laughed_by_me: data.action === "laughed",
      };
    case "repost":
      return {
        ...post,
        reposts: data.reposts as number,
        reposted_by_me: data.action === "re-posted",
      };
    case "save":
      return {
        ...post,
        saves: data.saves as number,
        saved_by_me: data.action === "saved",
      };
  }
}

function normalized(raw: Post): Post {
  return {
    ...normalizePost(raw),
    reactions: raw.reactions,
    my_reaction: raw.my_reaction,
    is_me: raw.is_me,
    reply_intent: raw.reply_intent,
    reply_source: raw.reply_source,
  };
}

function withoutEntry<T>(
  previous: Record<number, T>,
  postId: number,
): Record<number, T> {
  const next = { ...previous };
  delete next[postId];
  return next;
}

export default function AgoraThreadPage() {
  const { id } = useParams();
  const router = useRouter();
  const { token } = useAuth();
  const { readingView } = useReadingSettings();

  const [post, setPost] = useState<Post | null>(null);
  const [replies, setReplies] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [replyTexts, setReplyTexts] = useState<Record<number, string>>({});
  const [replyExtras, setReplyExtras] = useState<
    Record<number, ReplyExtrasValue>
  >({});
  const [replyErrors, setReplyErrors] = useState<Record<number, string>>({});
  const [sending, setSending] = useState<Record<number, boolean>>({});
  const [replyingTo, setReplyingTo] = useState<number | null>(null);
  const [slopModalPostId, setSlopModalPostId] = useState<number | null>(null);
  const request = useRef(0);
  const activeThread = useRef(String(id));

  const fetchThread = useCallback(async (postId: string) => {
    const version = ++request.current;
    setLoading(true);

    try {
      const res = await api.get(`/posts/${postId}`);
      if (version !== request.current) return;

      setPost(normalized(res.data.post));

      const repliesRes = await api.get(`/posts/${postId}/replies`);
      if (version !== request.current) return;

      const raw: Post[] = repliesRes.data.replies ?? [];
      const byId = new Map(raw.map((reply) => [reply.id, reply]));

      setReplies(
        normalizePosts(raw).map((reply) => {
          const source = byId.get(reply.id);

          return source
            ? {
                ...reply,
                reactions: source.reactions,
                my_reaction: source.my_reaction,
                is_me: source.is_me,
                reply_intent: source.reply_intent,
                reply_source: source.reply_source,
              }
            : reply;
        }),
      );
    } catch (error) {
      console.error("Error fetching thread:", error);
    } finally {
      if (version === request.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    activeThread.current = String(id);

    if (id) void fetchThread(String(id));

    return () => {
      request.current += 1;
    };
  }, [id, fetchThread]);

  function updatePost(postId: number, patch: Partial<Post>) {
    setPost((previous) =>
      previous?.id === postId ? { ...previous, ...patch } : previous,
    );
    setReplies((previous) =>
      previous.map((reply) =>
        reply.id === postId ? { ...reply, ...patch } : reply,
      ),
    );
  }

  const handleReact = async (
    postId: number,
    action: ReactionAction,
  ): Promise<boolean> => {
    if (!token) {
      router.push("/login");
      return false;
    }

    try {
      const res = await api.post(`/posts/${action}/${postId}`);

      setPost((previous) =>
        previous ? applyReaction(previous, postId, action, res.data) : previous,
      );

      setReplies((previous) =>
        previous.map((reply) => applyReaction(reply, postId, action, res.data)),
      );

      return res.data.action === "saved";
    } catch (error) {
      if (action === "save") throw error;
      console.error(error);
      return false;
    }
  };

  function handleReactionChange(postId: number, result: ReactionResult) {
    updatePost(postId, {
      reactions: result.reactions,
      my_reaction: result.mine,
    });
  }

  function clearDraft(postId: number) {
    setReplyTexts((previous) => withoutEntry(previous, postId));
    setReplyExtras((previous) => withoutEntry(previous, postId));
    setReplyErrors((previous) => withoutEntry(previous, postId));
  }

  const handleReply = async (parentId: number) => {
    const text = (replyTexts[parentId] || "").trim();
    if (!token || !text || sending[parentId]) return;

    const threadId = String(id);
    const body = new URLSearchParams({
      text,
      post_metadata: JSON.stringify({}),
      is_draft: "false",
      is_reply: "true",
      parent_post_id: String(parentId),
    });

    appendReplyExtras(body, replyExtras[parentId] ?? {});

    setSending((previous) => ({ ...previous, [parentId]: true }));
    setReplyErrors((previous) => withoutEntry(previous, parentId));

    try {
      await api.post("/posts/add", body);

      clearDraft(parentId);

      setReplyingTo((current) =>
        current === parentId ? null : current,
      );

      if (activeThread.current === threadId) {
        void fetchThread(threadId);
      }
    } catch (error) {
      console.error("Error posting reply:", error);

      setReplyErrors((previous) => ({
        ...previous,
        [parentId]: replyErrorMessage(error),
      }));
    } finally {
      setSending((previous) => withoutEntry(previous, parentId));
    }
  };

  const submitSlop = async (postId: number, reason: string) => {
    if (!token) return;

    try {
      await api.post(`/posts/slop/${postId}`, { reason });

      if (post?.id === postId) router.push("/agora");
      else setReplies((previous) => previous.filter((reply) => reply.id !== postId));
    } catch (error) {
      console.error(error);
    }
  };

  const toggleReplyBox = (postId: number) => {
    setReplyingTo((current) => current === postId ? null : postId);
  };

  const cancelReply = (postId: number) => {
    if (sending[postId]) return;

    setReplyingTo(null);
    clearDraft(postId);
  };

  const renderForumPost = (p: Post, index: number, isOP: boolean) => {
    const parent = p.parent_post_id != null
      ? p.parent_post_id === post?.id
        ? post
        : replies.find((reply) => reply.id === p.parent_post_id)
      : index > 0
        ? post
        : undefined;

    return (
      <ForumPost
        key={p.id}
        post={p}
        index={index}
        isOP={isOP}
        parentUsername={parent?.username}
        canInteract={Boolean(token)}
        isReplying={replyingTo === p.id}
        replyText={replyTexts[p.id] || ""}
        replyExtras={replyExtras[p.id] ?? {}}
        replyError={replyErrors[p.id]}
        replyBusy={Boolean(sending[p.id])}
        onReact={handleReact}
        onReactionChange={handleReactionChange}
        onSaveForLater={(postId) => updatePost(postId, { saved_by_me: true })}
        onToggleReply={toggleReplyBox}
        onReplyTextChange={(postId, text) =>
          setReplyTexts((previous) => ({ ...previous, [postId]: text }))
        }
        onReplyExtrasChange={(postId, extras) => {
          setReplyExtras((previous) => ({
            ...previous,
            [postId]: extras,
          }));
          setReplyErrors((previous) => withoutEntry(previous, postId));
        }}
        onSubmitReply={handleReply}
        onCancelReply={cancelReply}
        onQuote={(postId) => router.push(`/post/${postId}?quote=1`)}
        onSlop={setSlopModalPostId}
      />
    );
  };

  if (loading) {
    return (
      <div style={{
        minHeight: "100vh",
        background: "#e8e0d0",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "'Verdana', sans-serif",
        color: "#555",
      }}>
        loading thread...
      </div>
    );
  }

  if (!post) {
    return (
      <div style={{
        minHeight: "100vh",
        background: "#e8e0d0",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "'Verdana', sans-serif",
        color: "#555",
      }}>
        thread not found.
      </div>
    );
  }

  return (
    <div style={{
      minHeight: "100vh",
      background: "#e9e2d2",
      color: "#23352e",
      fontFamily: "Arial, sans-serif",
      fontSize: 16,
    }}>
      <FloatingButtons feedSettingsPath="/settings/agora" />

      <header style={{
        background: "linear-gradient(180deg, #2d5f4a 0%, #1a4035 100%)",
        color: "#fff",
        padding: "12px 20px",
        borderBottom: "3px solid #8faa70",
      }}>
        <div style={{ maxWidth: 1040, margin: "0 auto" }}>
          <h1 style={{ fontSize: 25, margin: 0 }}>agora</h1>
        </div>
      </header>

      <nav
        aria-label="breadcrumb"
        style={{
          background: "#d4cebd",
          padding: "0 16px",
          fontSize: 15,
          borderBottom: "1px solid #aaa48f",
        }}
      >
        <div style={{
          maxWidth: 1040,
          margin: "0 auto",
          display: "flex",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
          minHeight: 44,
        }}>
          <Link href="/" style={{ color: "#30382f" }}>home</Link>
          <span aria-hidden="true">›</span>
          <Link href="/agora" style={{ color: "#30382f" }}>agora forum</Link>
          <span aria-hidden="true">›</span>
          <strong
            title={briefText(post, truncate(post.text, BREADCRUMB_PREVIEW_CHARS))}
          >
            post
          </strong>
        </div>
      </nav>

      <main style={{
        maxWidth: 1040,
        margin: "0 auto",
        padding: "18px clamp(10px, 3vw, 30px)",
      }}>
        <h2
          style={{
            background: "#2d5f4a",
            color: "#fff",
            padding: "15px 20px",
            borderRadius: "6px 6px 0 0",
            fontSize: 21,
            fontWeight: 700,
            margin: 0,
            overflowWrap: "anywhere",
          }}
        >
          <BriefText post={post} text={truncate(post.text, THREAD_TITLE_PREVIEW_CHARS)} />
        </h2>

        {renderForumPost(post, 0, true)}

        {replies.length > 0 && (
          <section aria-label="replies">
            <h3 style={{
              background: "#d4cebd",
              padding: "10px 14px",
              fontSize: 15,
              margin: 0,
              color: "#30382f",
              border: "1px solid #b7b2a3",
            }}>
              {!readingView && <>{replies.length} </>}
              {replies.length === 1 ? "reply" : "replies"}
            </h3>
            {replies.map((reply, index) =>
              renderForumPost(reply, index + 1, reply.username === post.username),
            )}
          </section>
        )}

        <div style={{ textAlign: "center", padding: 16 }}>
          <Link
            href="/agora"
            style={{
              display: "inline-flex",
              alignItems: "center",
              minHeight: 44,
              color: "#2d5f4a",
              fontSize: 15,
            }}
          >
            ← back to forum
          </Link>
        </div>
      </main>

      {slopModalPostId !== null && (
        <SlopModal
          postId={slopModalPostId}
          onSubmit={submitSlop}
          onClose={() => setSlopModalPostId(null)}
        />
      )}
    </div>
  );
}
