"use client";

import { useEffect, useState, useCallback, useMemo, useRef } from "react";
import api from "@/lib/api";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import ReplyThread from "@/components/ReplyThread";
import FloatingButtons from "@/components/FloatingButtons";
import FeedState from "@/components/social/FeedState";
import SocialButton from "@/components/social/SocialButton";
import { Icon } from "@/components/softtouch/Icon";
import { normalizePost } from "@/lib/postUtils";
import { useAuth } from "@/hooks/useAuth";
import { usePostInteractions } from "@/hooks/usePostInteractions";
import type { Post } from "@/types/post";
import PostBody from "./PostBody";
import QuoteComposer from "./QuoteComposer";
import ReplyComposer from "./ReplyComposer";
import { REPLY_TREE_MAX_DEPTH } from "./constants";
import usePostChanges from "@/components/social/usePostChanges";

export default function PostDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const searchParams = useSearchParams();
  const quoteRequested = searchParams.get("quote") === "1";
  const replyRequested = searchParams.get("reply") === "1";
  const { token } = useAuth();
  const [sourcePost, setPost] = useState<Post | null>(null);
  const { controls: changes, status: changeStatus } = usePostChanges();
  const currentPost = sourcePost ? changes.read(sourcePost) : null;
  const deleted = Boolean(sourcePost && !currentPost);
  const [openReplies, setOpenReplies] = useState<Record<number, boolean>>({});
  const [repliesByPost, setRepliesByPost] = useState<Record<number, Post[]>>({});
  const [expandedMetadata, setExpandedMetadata] = useState(true);
  const [loading, setLoading] = useState(true);
  const [replyError, setReplyError] = useState(false);
  const [quoteMode, setQuoteMode] = useState(false);
  const [replyMode, setReplyMode] = useState(false);
  const version = useRef(0);
  const directReplies = (currentPost && repliesByPost[currentPost.id]) ?? [];
  const shownReplies = changes.list(directReplies).length;
  const deletedReplies = directReplies.length - shownReplies;
  // The server's count can include replies this reader isn't shown, and it
  // was read when the page loaded: a reply posted since then is on screen but
  // not in it, so the count is never lower than the replies shown.
  const serverCount = Math.max(0, (currentPost?.replies_count ?? 0) - deletedReplies);
  const shownCount = Math.max(serverCount, shownReplies);
  // One object per change, not per render: effects below depend on `post`.
  const post = useMemo(
    () => currentPost && shownCount !== currentPost.replies_count
      ? { ...currentPost, replies_count: shownCount }
      : currentPost,
    [currentPost, shownCount],
  );

  useEffect(() => {
    if (deleted) router.replace("/");
  }, [deleted, router]);

  const fetchReplies = useCallback(async function loadReplies(
    postId: number,
    depth = 0,
    request = version.current,
  ): Promise<void> {
    try {
      const response = await api.get(`/posts/${postId}/replies`);
      if (request !== version.current) return;

      const replies: Post[] = (response.data.replies || []).map((reply: Post) => ({
        ...reply,
        is_me: reply.is_me ?? false,
        saved_by_me: reply.saved_by_me ?? false,
      }));

      setRepliesByPost((prev) => ({ ...prev, [postId]: replies }));
      setOpenReplies((prev) => {
        const next = { ...prev };
        for (const reply of replies) next[reply.id] = true;
        return next;
      });

      if (depth < REPLY_TREE_MAX_DEPTH) {
        await Promise.all(replies.map((reply) => loadReplies(reply.id, depth + 1, request)));
      }
    } catch (error) {
      if (request !== version.current) return;
      console.error("Error fetching replies:", error);
      setReplyError(true);
    }
  }, []);

  const fetchPost = useCallback(async (postId: string) => {
    const request = ++version.current;
    setLoading(true);
    setPost(null);
    setReplyError(false);
    setRepliesByPost({});
    setExpandedMetadata(true);

    try {
      const response = await api.get(`/posts/${postId}`);
      if (request !== version.current) return;
      const value = response.data.post;
      setPost({
        ...normalizePost(value),
        is_me: value.is_me ?? false,
        edited_at: value.edited_at ?? null,
        quote_unavailable: value.quote_unavailable ?? false,
      });
      setOpenReplies({ [Number(postId)]: true });
      await fetchReplies(Number(postId), 0, request);
    } catch (error) {
      if (request === version.current) console.error("Error fetching post:", error);
    } finally {
      if (request === version.current) setLoading(false);
    }
  }, [fetchReplies]);

  useEffect(() => {
    if (id) void fetchPost(String(id));
    return () => { version.current += 1; };
  }, [id, fetchPost]);

  useEffect(() => {
    setQuoteMode(quoteRequested);
    setReplyMode(replyRequested);
  }, [id, quoteRequested, replyRequested]);

  async function handleToggleReplies(postId: number) {
    setOpenReplies((prev) => ({ ...prev, [postId]: !prev[postId] }));
    if (!openReplies[postId]) await fetchReplies(postId);
  }

  const setPosts = useCallback((update: (prev: Post[]) => Post[]) => {
    setPost((prev) => {
      if (!prev) return prev;
      return update([prev])[0] || prev;
    });
  }, []);

  const leaveIfCurrent = useCallback((postId: number) => {
    if (post?.id === postId) router.push("/");
  }, [post, router]);

  const actions = usePostInteractions(setPosts, { onRemoved: leaveIfCurrent });

  return (
    <main className="rs-page rs-detail rs-stack">
      <FloatingButtons />
      <div className="rs-row">
        <Link href="/" className="rs-link">
          <Icon name="back" />
          <span>Back to feed</span>
        </Link>
      </div>

      {changeStatus}
      {deleted ? null : loading ? (
        <FeedState state="loading" title="Loading post..." />
      ) : !post ? (
        <FeedState
          state="error"
          title="Post not found."
          onRetry={() => void fetchPost(String(id))}
        >
          <p>The post may be unavailable or the connection may have failed.</p>
        </FeedState>
      ) : (
        <>
          <PostBody
            post={post}
            expandedMetadata={expandedMetadata}
            onToggleMetadata={() => setExpandedMetadata((prev) => !prev)}
            {...actions}
            changes={changes}
            onQuote={() => setQuoteMode(true)}
            onToggleReplies={handleToggleReplies}
          />

          {quoteMode && token && (
            <QuoteComposer post={post} onClose={() => setQuoteMode(false)} />
          )}

          {replyMode && token && (
            <ReplyComposer
              post={post}
              onPosted={() => { setReplyMode(false); void fetchReplies(post.id); }}
              onClose={() => setReplyMode(false)}
            />
          )}

          <section className="rs-stack" aria-labelledby="rs-replies-title">
            <h3 className="rs-section-title" id="rs-replies-title">
              Replies ({post.replies_count ?? 0})
            </h3>

            {replyError && (
              <div role="alert" className="rs-row">
                <p className="rs-grow">Some replies couldn&apos;t load.</p>
                <SocialButton
                  icon="refresh"
                  onClick={() => {
                    setReplyError(false);
                    void fetchReplies(post.id);
                  }}
                >
                  Try again
                </SocialButton>
              </div>
            )}

            <ReplyThread
              parentId={post.id}
              openReplies={openReplies}
              repliesByPost={repliesByPost}
              onToggleReplies={handleToggleReplies}
              onFetchReplies={(postId) => fetchReplies(postId)}
              {...actions}
              changes={changes}
            />
          </section>
        </>
      )}
    </main>
  );
}
