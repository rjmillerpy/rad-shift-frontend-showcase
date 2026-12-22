"use client";

import { useEffect, useState, type ReactNode } from "react";
import api from "@/lib/api";
import type { Post } from "@/types/post";
import styles from "./SavedPosts.module.css";

type SavedPostsProps = {
  posts: Post[];
  renderPost: (post: Post, index: number) => ReactNode;
  onKeepSaved?: (post: Post) => void;
  visiblePosts?: (posts: Post[]) => Post[];
  refreshKey?: number;
};

export default function SavedPosts({
  posts,
  renderPost,
  onKeepSaved,
  visiblePosts,
  refreshKey = 0,
}: SavedPostsProps) {
  const [later, setLater] = useState(false);
  const [laterPosts, setLaterPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [pending, setPending] = useState<number[]>([]);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!later) return;

    let current = true;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const { data } = await api.get<{ posts: Post[] }>("/posts/saved/later");

        if (current) setLaterPosts(data.posts ?? []);
      } catch {
        if (current) setError("couldn’t load saved posts.");
      } finally {
        if (current) setLoading(false);
      }
    }

    void load();

    return () => {
      current = false;
    };
  }, [later, retry, refreshKey]);

  async function keepSaved(post: Post) {
    if (pending.includes(post.id)) return;

    setPending((previous) => [...previous, post.id]);
    setStatus("");

    try {
      const { data } = await api.delete<{ saved: boolean; later: false }>(
        `/posts/save/${post.id}/later`,
      );

      setLaterPosts((previous) =>
        previous.filter((item) => item.id !== post.id),
      );

      if (data.saved) onKeepSaved?.({ ...post, saved_by_me: true });
      setStatus(data.saved ? "kept in saved" : "removed from for later");
    } catch {
      setStatus("couldn’t update that post. try again.");
    } finally {
      setPending((previous) => previous.filter((id) => id !== post.id));
    }
  }

  const currentById = new Map(posts.map((post) => [post.id, post]));

  const list = later
    ? laterPosts.map((post) => currentById.get(post.id) ?? post)
    : posts;

  const visible = visiblePosts ? visiblePosts(list) : list;

  return (
    <section className={styles.saved} aria-label="saved">
      <div className={styles.heading}>
        <h3>saved</h3>
        <p>only you can see this list.</p>
      </div>

      <div className={styles.tabs} role="group" aria-label="saved posts">
        <button
          type="button"
          aria-pressed={!later}
          onClick={() => {
            setLater(false);
            setStatus("");
          }}
        >
          all saved
        </button>
        <button
          type="button"
          aria-pressed={later}
          onClick={() => {
            setLater(true);
            setStatus("");
          }}
        >
          for later
        </button>
      </div>

      <div role="status" aria-live="polite">
        {status && <p className={styles.message}>{status}</p>}
      </div>

      {later && loading ? (
        <p className={styles.message}>loading…</p>
      ) : later && error ? (
        <div role="alert">
          {error}
          <button
            type="button"
            className={styles.retry}
            onClick={() => setRetry((value) => value + 1)}
          >
            try again
          </button>
        </div>
      ) : visible.length === 0 ? (
        <p>{later ? "nothing for later yet." : "no saved posts yet."}</p>
      ) : (
        <div className="rs-feed-list">
          {visible.map((post, index) => (
            <div className={styles.item} key={post.id}>
              {renderPost(post, index)}
              {later && (
                <button
                  type="button"
                  className={styles.keep}
                  disabled={pending.includes(post.id)}
                  onClick={() => void keepSaved(post)}
                >
                  keep in saved only
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
