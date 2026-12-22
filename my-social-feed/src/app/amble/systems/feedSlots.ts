import api from "@/lib/api";
import { accountOf, SESSION_ACCOUNT_EVENT } from "@/lib/session";
import type { Post } from "@/types/post";
import { AUTH_TOKEN_STORAGE_KEY, API_TIMEOUT_MS } from "../data/constants";
import { AmblePostSchema, type AmblePost } from "../data/schema";

type FeedEntry = {
  account: string;
  limit: number;
  posts: Promise<Post[]>;
};

let feed: FeedEntry | null = null;
let generation = 0;

export function readerAccount(): string | null {
  if (typeof window === "undefined") return null;

  try {
    const token = window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY);
    return token ? accountOf(token) : null;
  } catch {
    return null;
  }
}

export function subscribeToReader(listener: () => void): () => void {
  if (typeof window === "undefined") return () => undefined;

  let account = readerAccount();

  const check = () => {
    const next = readerAccount();
    if (account === next) return;

    account = next;
    resetReaderFeed();
    listener();
  };

  const storage = (event: StorageEvent) => {
    if (event.key === null || event.key === AUTH_TOKEN_STORAGE_KEY) {
      check();
    }
  };

  window.addEventListener("storage", storage);
  window.addEventListener(SESSION_ACCOUNT_EVENT, check);
  window.addEventListener("pageshow", check);
  window.addEventListener("focus", check);
  document.addEventListener("visibilitychange", check);

  return () => {
    window.removeEventListener("storage", storage);
    window.removeEventListener(SESSION_ACCOUNT_EVENT, check);
    window.removeEventListener("pageshow", check);
    window.removeEventListener("focus", check);
    document.removeEventListener("visibilitychange", check);
  };
}

export function resetReaderFeed(): void {
  generation += 1;
  feed = null;
}

export function assertReader(account: string | null): asserts account is string {
  if (!account || readerAccount() !== account) {
    throw new Error("The signed-in reader changed.");
  }
}

/**
 * A visit has one ordered feed snapshot. A larger response can also
 * satisfy a smaller request. Failed requests never become cached results.
 */
export function readerFeed(limit: number): Promise<Post[]> {
  const account = readerAccount();

  if (!account) {
    resetReaderFeed();
    return Promise.reject(new Error("Sign in to read your feed."));
  }

  if (!Number.isSafeInteger(limit) || limit <= 0) {
    return Promise.resolve([]);
  }

  if (feed && feed.account !== account) resetReaderFeed();

  const visit = generation;

  if (!feed || feed.limit < limit) {
    const config = {
      params: { offset: 0, limit },
      timeout: API_TIMEOUT_MS,
      seenAccount: account,
    };

    const posts: Promise<Post[]> = api
      .get("/posts/algo", config)
      .then((response) => {
        assertReader(account);

        if (generation !== visit) {
          throw new Error("This Amble visit has ended.");
        }

        const rows: unknown = response.data?.posts;
        if (!Array.isArray(rows)) throw new Error("Invalid reader feed.");

        return rows.map((row: unknown) => {
          if (
            !row ||
            typeof row !== "object" ||
            !("username" in row) ||
            typeof row.username !== "string"
          ) {
            throw new Error("Invalid reader feed post.");
          }

          const parsed = AmblePostSchema.parse({
            ...row,
            author: row.username,
          });

          return {
            ...row,
            ...toFeedPost(parsed),
          } as Post;
        });
      })
      .catch((error: unknown) => {
        if (feed?.posts === posts) feed = null;
        throw error;
      });

    feed = { account, limit, posts };
  }

  return feed.posts.then((posts) => {
    assertReader(account);

    if (generation !== visit) {
      throw new Error("This Amble visit has ended.");
    }

    return posts.slice(0, limit);
  });
}

export function slotsNeeded(slots: Readonly<Record<string, number>>): number {
  const places = Object.values(slots);
  return places.length === 0 ? 0 : Math.max(...places) + 1;
}

export function toAmblePost(post: Post): AmblePost {
  return AmblePostSchema.parse({
    ...post,
    author: post.username,
    content_warning: post.content_warning ?? null,
    ai_label: post.ai_label ?? null,
    community_note: post.community_note ?? null,
  });
}

export function toFeedPost(post: AmblePost): Post {
  const { author, ...rest } = post;

  return {
    ...rest,
    username: author,
    shares: post.shares ?? 0,
    laughs: post.laughs ?? 0,
  };
}

export const _resetReaderFeedForTests = resetReaderFeed;
