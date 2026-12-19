"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import api from "@/lib/api";
import { normalizePost } from "@/lib/postUtils";
import { PAGE_SIZE } from "@/lib/constants";
import type { Post } from "@/types/post";
import type { Branch } from "./BranchChips";
import { RANDOM_SEED_LIMIT } from "./constants";

export type FeedTab = "algo" | "following" | "random" | "branches";

const endpoints: Record<FeedTab, string> = {
  algo: "/posts/algo",
  following: "/posts/following",
  random: "/posts/random",
  branches: "/posts/branches",
};

const newSeed = () => Math.floor(Math.random() * RANDOM_SEED_LIMIT);

type Status = "loading" | "ready" | "error" | "more" | "more-error";

export function usePlainFeed(token: string | null) {
  const [posts, setPosts] = useState<Post[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [activeTab, setActiveTab] = useState<FeedTab>("algo");
  const [status, setStatus] = useState<Status>("loading");
  const [hasMore, setHasMore] = useState(false);
  const [branchError, setBranchError] = useState(false);
  const request = useRef(0);
  const seed = useRef<number | null>(null);
  const currentTab = useRef<FeedTab>("algo");

  const fetchPosts = useCallback(async (tab: FeedTab, append = false, offset = 0) => {
    const version = ++request.current;
    currentTab.current = tab;
    setActiveTab(tab);
    setStatus(append ? "more" : "loading");

    if (!append) {
      setHasMore(false);
      setBranchError(false);
    }

    if (seed.current === null) seed.current = newSeed();

    try {
      const url = endpoints[tab === "following" && !token ? "algo" : tab];
      const params = tab === "random"
        ? { offset, limit: PAGE_SIZE, seed: seed.current }
        : { offset, limit: PAGE_SIZE };
      const response = await api.get(url, { params });

      // A slower response from an earlier tab must never replace the current feed.
      if (request.current !== version) return;

      const incoming: Post[] = response.data.posts.map((post: Post) => ({
        ...normalizePost(post),
        is_me: post.is_me ?? false,
      }));

      setPosts((previous) => append ? [...previous, ...incoming] : incoming);
      setHasMore(response.data.has_more ?? false);
      if (tab === "branches") setBranches(response.data.branches ?? []);
      setStatus("ready");
    } catch (error) {
      if (request.current !== version) return;
      console.error("Error fetching posts:", error);
      setStatus(append ? "more-error" : "error");
    }
  }, [token]);

  useEffect(() => {
    void fetchPosts("algo");
    return () => { request.current += 1; };
  }, [fetchPosts]);

  async function followBranch(topic: string) {
    const version = request.current;
    setBranchError(false);
    try {
      await api.post("/posts/topics/follow", { topic });
      if (currentTab.current === "branches" && version === request.current) {
        void fetchPosts("branches");
      }
    } catch (error) {
      console.error("Error following topic:", error);
      if (version === request.current) setBranchError(true);
    }
  }

  function shuffle() {
    const previous = seed.current;
    const next = newSeed();
    seed.current = next === previous ? (next + 1) % RANDOM_SEED_LIMIT : next;
    void fetchPosts("random");
  }

  return {
    posts,
    setPosts,
    branches,
    activeTab,
    status,
    hasMore,
    branchError,
    followBranch,
    shuffle,
    changeTab: (tab: string) => void fetchPosts(tab as FeedTab),
    reload: () => void fetchPosts(activeTab),
    loadMore: () => void fetchPosts(activeTab, true, posts.length),
  };
}
