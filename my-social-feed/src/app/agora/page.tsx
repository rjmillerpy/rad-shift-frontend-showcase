"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  AI_TAG,
  briefText,
  isAiLabelled,
  showsMedia,
} from "@/components/feedMode/postSafety";
import FloatingButtons from "@/components/FloatingButtons";
import api from "@/lib/api";
import { DEFAULT_AVATAR } from "@/lib/config";
import { proxyIfNeeded } from "@/lib/utils";
import { normalizePosts } from "@/lib/postUtils";
import { useAuth } from "@/hooks/useAuth";
import type { Post } from "@/types/post";
import {
  AGORA_TABS,
  type AgoraTabKey,
  LIST_ROW_PREVIEW_CHARS,
  POSTS_PER_PAGE,
} from "./constants";
import styles from "./agora.module.css";

function truncate(text: string, cap: number): string {
  return text.length > cap ? `${text.slice(0, cap)}…` : text;
}

export default function AgoraPage() {
  const router = useRouter();
  const { token } = useAuth();
  const [posts, setPosts] = useState<Post[]>([]);
  const [tab, setTab] = useState<AgoraTabKey>("algo");
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);

  const fetchPosts = useCallback(async (feedTab: AgoraTabKey, pg: number) => {
    setLoading(true);
    try {
      const endpoint = feedTab === "following" ? "/posts/following" : "/posts/algo";
      const response = await api.get(endpoint, {
        params: { offset: pg * POSTS_PER_PAGE, limit: POSTS_PER_PAGE },
      });
      setPosts(normalizePosts(response.data.posts));
      setHasMore(response.data.has_more ?? false);
      setPage(pg);
    } catch (error) {
      console.error("Error fetching posts:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchPosts(tab, 0);
  }, [tab, token, fetchPosts]);

  return (
    <div className={styles.forum}>
      <FloatingButtons feedSettingsPath="/settings/agora" />

      <header className={styles.header}>
        <div className={styles.inner}>
          <h1>Agora</h1>
          {token ? (
            <Link href="/profile">My Profile</Link>
          ) : (
            <Link href="/login">Log In / Register</Link>
          )}
        </div>
      </header>

      <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
        <div className={styles.inner}>
          <Link href="/">Home</Link>
          <span aria-hidden="true"> &gt; </span>
          <strong>Agora Forum</strong>
        </div>
      </nav>

      <div className={styles.content}>
        <div className={styles.tabs}>
          {AGORA_TABS.map((item) => (
            <button
              type="button"
              key={item.key}
              data-testid={`tab-${item.key}`}
              aria-pressed={tab === item.key}
              onClick={() => {
                setTab(item.key);
                setPage(0);
              }}
            >
              {item.label}
            </button>
          ))}
        </div>

        <table
          data-testid="forum-table"
          className={styles.table}
          aria-label="Agora Forum"
          aria-busy={loading}
        >
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col">Post</th>
              <th scope="col">Author</th>
              <th scope="col">Stats</th>
              <th scope="col">Date</th>
            </tr>
          </thead>

          <tbody>
            {!posts.length ? (
              <tr>
                <td colSpan={5} className={styles.empty}>
                  {loading ? "Loading posts..." : "No posts yet. Be the first!"}
                </td>
              </tr>
            ) : posts.map((post, index) => {
              const postNum = page * POSTS_PER_PAGE + index + 1;
              const postedAt = new Date(post.unix_timestamp * 1000);
              const preview = briefText(
                post,
                truncate(post.text, LIST_ROW_PREVIEW_CHARS),
              );
              const media = showsMedia(post);

              return (
                <tr
                  key={post.id}
                  data-testid={`post-row-${post.id}`}
                  className={styles.row}
                  onClick={(event) => {
                    if (event.target instanceof Element && event.target.closest("a")) return;
                    router.push(`/agora/${post.id}`);
                  }}
                >
                  <td className={styles.number}>{postNum}</td>

                  <td className={styles.post}>
                    <Link
                      className={styles.subject}
                      href={`/agora/${post.id}`}
                    >
                      {preview || "Open post"}
                    </Link>
                    <div className={styles.labels}>
                      {isAiLabelled(post) && <strong>[{AI_TAG}]</strong>}
                      {post.automated && <strong>[Automated]</strong>}
                      {media && post.image_url && <span>[img]</span>}
                      {media && post.video_url && <span>[video]</span>}
                      {media && post.audio_url && <span>[audio]</span>}
                    </div>
                  </td>

                  <td className={styles.author}>
                    <Link href={`/profile/${post.username}`}>
                      <Image
                        src={proxyIfNeeded(post.profile_picture_url || DEFAULT_AVATAR) ?? DEFAULT_AVATAR}
                        width={30}
                        height={30}
                        alt=""
                        unoptimized
                      />
                      <span>{post.username}</span>
                    </Link>
                  </td>

                  <td className={styles.stats}>
                    <div>
                      <span>❤️ {post.likes}</span>
                      <span>😂 {post.laughs ?? 0}</span>
                      <span>🔁 {post.reposts}</span>
                      {(post.replies_count ?? 0) > 0 && (
                        <span>
                          💬 {post.replies_count}
                          {" "}{post.replies_count === 1 ? "reply" : "replies"}
                        </span>
                      )}
                    </div>
                  </td>

                  <td className={styles.date}>
                    <time dateTime={postedAt.toISOString()}>
                      <span>{postedAt.toLocaleDateString()}</span>
                      <span>{postedAt.toLocaleTimeString()}</span>
                    </time>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <div className={styles.pagination}>
          <div>
            <button
              type="button"
              data-testid="prev-page"
              onClick={() => void fetchPosts(tab, Math.max(0, page - 1))}
              disabled={page === 0 || loading}
            >
              « Prev
            </button>
            <span>Page {page + 1}</span>
            <button
              type="button"
              data-testid="next-page"
              onClick={() => void fetchPosts(tab, page + 1)}
              disabled={!hasMore || loading}
            >
              Next »
            </button>
          </div>
          <span>
            Showing {posts.length > 0 ? page * POSTS_PER_PAGE + 1 : 0}-
            {page * POSTS_PER_PAGE + posts.length} posts
          </span>
        </div>

        <footer className={styles.footer}>Powered by RadShift Agora</footer>
      </div>
    </div>
  );
}
