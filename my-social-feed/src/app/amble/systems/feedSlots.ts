/**
 * Anchors that show the reader's own feed (data/townTypes.ts feedSlots): the
 * dungeon's wall scratchings, in feed order. The feed is read once per visit
 * to the town and shared by every slot, so the floors read top to bottom.
 */
import api from "@/lib/api";
import type { Post } from "@/types/post";
import type { AmblePost } from "../data/schema";

let feed: Promise<Post[]> | null = null;

/** The first `limit` posts of the reader's feed, fetched once; a failed fetch is retried next time. */
export function readerFeed(limit: number): Promise<Post[]> {
  feed ??= api
    .get("/posts/algo", { params: { offset: 0, limit } })
    .then((res) => (res?.data?.posts ?? []) as Post[])
    .catch((error: unknown) => {
      feed = null;
      throw error;
    });
  return feed;
}

/** How many feed posts the town's slots need. */
export function slotsNeeded(slots: Readonly<Record<string, number>>): number {
  const places = Object.values(slots);
  return places.length === 0 ? 0 : Math.max(...places) + 1;
}

/** A feed post in the shape the dialogue frame shows, safety labels included. */
export function toAmblePost(post: Post): AmblePost {
  return {
    id: post.id,
    author: post.username,
    text: post.text,
    unix_timestamp: post.unix_timestamp,
    likes: post.likes ?? 0,
    reposts: post.reposts ?? 0,
    saves: post.saves ?? 0,
    liked_by_me: Boolean(post.liked_by_me),
    reposted_by_me: Boolean(post.reposted_by_me),
    content_warning: post.content_warning ?? null,
    ai_label: post.ai_label ?? null,
    community_note: post.community_note ?? null,
  };
}

export function _resetReaderFeedForTests(): void {
  feed = null;
}
