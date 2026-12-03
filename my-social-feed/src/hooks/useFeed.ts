"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import api from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { normalizePosts } from "@/lib/postUtils";
import type { Post } from "@/types/post";

/** The two feeds every mode offers: Discover (the ranked feed) and Following. */
export const FEED_TABS = ["algo", "following"] as const;
export type FeedTab = (typeof FEED_TABS)[number];
export const FEED_ENDPOINTS: Record<FeedTab, string> = {
  algo: "/posts/algo",
  following: "/posts/following",
};

export interface Feed {
  posts: Post[];
  setPosts: (fn: (prev: Post[]) => Post[]) => void;
  /** True while the first page loads; later pages load behind what's shown. */
  loading: boolean;
  hasMore: boolean;
  /** Why the last load failed, for the page to show; null when it didn't. */
  error: string | null;
  loadMore: () => void;
}

/**
 * One feed's posts, a page at a time. Starts over when the tab or the
 * viewer changes. Each mode lays the posts out its own way; this is the
 * part they all shared, copied per page before (product roadmap Phase 5).
 */
export function useFeed(tab: FeedTab, pageSize: number): Feed {
  const { token } = useAuth();
  const [posts, setPostsState] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const shown = useRef(0); // how many posts are loaded: where the next page starts
  const generation = useRef(0); // bumped on each restart, so a late page from the old tab is dropped

  useEffect(() => {
    shown.current = posts.length;
  }, [posts]);

  const fetchPage = useCallback(
    async (offset: number) => {
      const mine = generation.current;
      if (offset === 0) setLoading(true);
      setError(null);
      try {
        const res = await api.get(FEED_ENDPOINTS[tab], { params: { offset, limit: pageSize } });
        if (mine !== generation.current) return;
        const fetched = normalizePosts(res.data.posts);
        setPostsState((prev) => (offset === 0 ? fetched : [...prev, ...fetched]));
        setHasMore(res.data.has_more ?? false);
      } catch (e) {
        if (mine !== generation.current) return;
        console.error("Loading the feed failed:", e);
        setError("Couldn't load posts. Try again in a moment.");
      } finally {
        if (mine === generation.current) setLoading(false);
      }
    },
    [tab, pageSize],
  );

  useEffect(() => {
    generation.current += 1;
    setPostsState([]);
    shown.current = 0;
    void fetchPage(0);
  }, [fetchPage, token]);

  const setPosts = useCallback((fn: (prev: Post[]) => Post[]) => setPostsState(fn), []);
  const loadMore = useCallback(() => void fetchPage(shown.current), [fetchPage]);

  return { posts, setPosts, loading, hasMore, error, loadMore };
}
