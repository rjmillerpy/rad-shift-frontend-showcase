"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import api from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { useReadingSettings } from "@/hooks/useReadingSettings";
import { normalizePosts } from "@/lib/postUtils";
import type { Post } from "@/types/post";

/** The ranked feed and the accounts the reader follows. */
export const FEED_TABS = ["algo", "following"] as const;
export type FeedTab = (typeof FEED_TABS)[number];

export const FEED_ENDPOINTS: Record<FeedTab, string> = {
  algo: "/posts/algo",
  following: "/posts/following",
};

export interface Feed {
  /** Only the posts the mode should currently display. */
  posts: Post[];
  setPosts: (fn: (prev: Post[]) => Post[]) => void;
  loading: boolean;
  hasMore: boolean;
  error: string | null;
  loadMore: () => void;

  /** Optional so existing mode adapters and test fixtures remain compatible. */
  atStoppingPoint?: boolean;
  showFiveMore?: () => void;
  loadingMore?: boolean;
  setSelfManaged?: (value: boolean) => void;
}

const EXTRA_POSTS = 5;

export function useFeed(tab: FeedTab, pageSize: number): Feed {
  const { token } = useAuth();
  const { stopAfter } = useReadingSettings();

  const [fetchedPosts, setFetchedPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [serverHasMore, setServerHasMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [extra, setExtra] = useState(0);
  const [selfManaged, setSelfManaged] = useState(false);

  const generation = useRef(0);
  const offset = useRef(0);
  const inFlight = useRef(false);

  const limit = selfManaged || stopAfter === 0
    ? Infinity
    : stopAfter + extra;

  const posts = useMemo(
    () => fetchedPosts.length > limit
      ? fetchedPosts.slice(0, limit)
      : fetchedPosts,
    [fetchedPosts, limit],
  );

  const hasMore = fetchedPosts.length > posts.length || serverHasMore;
  const atStoppingPoint = Number.isFinite(limit) &&
    posts.length >= limit &&
    hasMore;

  const fetchPage = useCallback(async () => {
    if (inFlight.current) return;

    const mine = generation.current;
    const start = offset.current;

    inFlight.current = true;
    setError(null);

    if (start === 0) setLoading(true);
    else setLoadingMore(true);

    try {
      const response = await api.get(FEED_ENDPOINTS[tab], {
        params: { offset: start, limit: pageSize },
      });

      if (mine !== generation.current) return;

      const fetched = normalizePosts(response.data.posts);

      // The server cursor tracks fetched records, including buffered posts.
      // Local edits to visible posts must not move this cursor.
      offset.current = start + fetched.length;

      setFetchedPosts((previous) =>
        start === 0 ? fetched : [...previous, ...fetched],
      );

      setServerHasMore(
        fetched.length > 0 && Boolean(response.data.has_more),
      );
    } catch (reason) {
      if (mine !== generation.current) return;

      console.error("Loading the feed failed:", reason);
      setError("Couldn't load posts. Try again in a moment.");
    } finally {
      if (mine === generation.current) {
        inFlight.current = false;
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, [tab, pageSize]);

  useEffect(() => {
    generation.current += 1;
    offset.current = 0;
    inFlight.current = false;

    setFetchedPosts([]);
    setServerHasMore(false);
    setExtra(0);
    setLoadingMore(false);

    void fetchPage();

    return () => {
      generation.current += 1;
      inFlight.current = false;
    };
  }, [fetchPage, token]);

  useEffect(() => {
    setExtra(0);
  }, [stopAfter]);

  // A five-post request can cross a server page boundary. Keep consuming
  // whole pages until the requested five are available or the feed ends.
  useEffect(() => {
    if (
      !selfManaged &&
      stopAfter !== 0 &&
      extra > 0 &&
      fetchedPosts.length < limit &&
      serverHasMore &&
      !loading &&
      !loadingMore &&
      !error
    ) {
      void fetchPage();
    }
  }, [
    selfManaged,
    stopAfter,
    extra,
    fetchedPosts.length,
    limit,
    serverHasMore,
    loading,
    loadingMore,
    error,
    fetchPage,
  ]);

  const setPosts = useCallback(
    (fn: (previous: Post[]) => Post[]) => {
      setFetchedPosts((previous) => {
        if (previous.length <= limit) return fn(previous);

        const visible = previous.slice(0, limit);
        const buffered = previous.slice(limit);

        return [...fn(visible), ...buffered];
      });
    },
    [limit],
  );

  const loadMore = useCallback(() => {
    if (atStoppingPoint || inFlight.current) return;

    if (serverHasMore || error) {
      void fetchPage();
    }
  }, [atStoppingPoint, serverHasMore, error, fetchPage]);

  const showFiveMore = useCallback(() => {
    if (!atStoppingPoint || inFlight.current) return;
    setExtra((previous) => previous + EXTRA_POSTS);
  }, [atStoppingPoint]);

  return {
    posts,
    setPosts,
    loading,
    hasMore,
    error,
    loadMore,
    atStoppingPoint,
    showFiveMore,
    loadingMore,
    setSelfManaged,
  };
}
