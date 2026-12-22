"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import api from "@/lib/api";
import { accountOf } from "@/lib/session";
import { normalizePosts } from "@/lib/postUtils";
import { briefText } from "@/components/feedMode/postSafety";
import type { Post } from "@/types/post";
import styles from "./reading.module.css";

const SESSION_PREFIX = "radshift.saved-back.v1.";

function sessionKey(token: string): string {
  try {
    return SESSION_PREFIX + (accountOf(token) ?? "signed-in");
  } catch {
    return SESSION_PREFIX + "signed-in";
  }
}

// Storage can be unavailable in private browsing. Keep the same once-only
// behavior for the lifetime of the current document in that case.
const memoryClaims = new Set<string>();

function claimSession(key: string): boolean {
  try {
    if (window.sessionStorage.getItem(key)) return false;
    window.sessionStorage.setItem(key, "1");
    return true;
  } catch {
    if (memoryClaims.has(key)) return false;
    memoryClaims.add(key);
    return true;
  }
}

interface SavedCardState {
  key: string;
  post: Post;
}

export default function SavedForLaterCard() {
  const { token } = useAuth();
  const key = token ? sessionKey(token) : null;

  const [saved, setSaved] = useState<SavedCardState | null>(null);
  const [removing, setRemoving] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;

    setSaved(null);
    setRemoving(false);
    setFailed(false);

    if (!key) return;

    async function load() {
      // Let Strict Mode finish its setup/cleanup cycle before claiming.
      await Promise.resolve();

      if (cancelled || !key || !claimSession(key)) return;

      try {
        const response = await api.post<{ posts: Post[] }>(
          "/posts/saved/back",
        );

        if (cancelled) return;

        const [post] = normalizePosts(response.data.posts ?? []);

        if (post) setSaved({ key, post });
      } catch {
        // A background suggestion should never interrupt the feed.
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, [key]);

  if (!saved || saved.key !== key) return null;

  const { post } = saved;
  const preview = briefText(
    post,
    post.text.length > 180
      ? `${post.text.slice(0, 180)}…`
      : post.text,
  );

  async function keepSaved() {
    if (removing) return;

    setRemoving(true);
    setFailed(false);

    try {
      await api.delete(`/posts/save/${post.id}/later`);

      setSaved((current) =>
        current?.key === key && current.post.id === post.id
          ? null
          : current,
      );
    } catch {
      setFailed(true);
    } finally {
      setRemoving(false);
    }
  }

  return (
    <article
      className={styles.returnCard}
      aria-label="you saved this for later"
    >
      <div className={styles.returnCopy}>
        <h3>you saved this for later</h3>

        <div className={styles.returnSubject}>
          {preview ? (
            <span className="keep-case">{preview}</span>
          ) : (
            "saved post"
          )}
        </div>

        <p>
          <span className="keep-case">{post.username}</span>
        </p>

        {failed && (
          <p role="alert">couldn&apos;t change that. try again?</p>
        )}
      </div>

      <div className={styles.actions}>
        <Link
          className={styles.primary}
          href={`/agora/${post.id}`}
        >
          open post
        </Link>

        <button
          type="button"
          className={styles.plain}
          disabled={removing}
          onClick={() => void keepSaved()}
        >
          keep in saved only
        </button>
      </div>
    </article>
  );
}
