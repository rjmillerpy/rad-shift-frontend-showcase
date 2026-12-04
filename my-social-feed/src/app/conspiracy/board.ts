/**
 * Conspiracy Board: posts pinned to a corkboard, with red string between
 * any two that share something: a hashtag, a mention, or the poster. Pure.
 *
 * A post with a content warning is strung up only by its poster: its words
 * (and so its tags) stay behind its cover.
 */
import { hashString } from "@/components/feedMode/seeded";
import type { Post } from "@/types/post";

export const MAX_PINS = 12;
export const MAX_STRINGS = 24;

export interface Thread { from: number; to: number; because: string }

/** The things a post can be strung up by: "#tag", "@name", and "posted by @poster". */
export function cluesOf(post: Pick<Post, "username" | "text" | "content_warning">): string[] {
  const poster = `posted by @${post.username.toLowerCase()}`;
  if (post.content_warning) return [poster];
  const tags = (post.text.match(/[#@][A-Za-z0-9_]+/g) ?? []).map((t) => t.toLowerCase());
  return [...new Set([...tags, poster])];
}

/** Every pair of pinned posts that share a clue, once each, by the first clue they share. */
export function threadsBetween(posts: readonly Post[]): Thread[] {
  const clues = posts.map(cluesOf);
  const threads: Thread[] = [];
  for (let a = 0; a < posts.length; a++) {
    for (let b = a + 1; b < posts.length; b++) {
      const shared = clues[a].find((c) => clues[b].includes(c));
      if (shared) threads.push({ from: posts[a].id, to: posts[b].id, because: shared });
      if (threads.length === MAX_STRINGS) return threads;
    }
  }
  return threads;
}

/** How a pinned note sits: a slight tilt and a pin colour, the same for the same post. */
export function pinStyle(postId: number): { tilt: number; pin: string } {
  const h = hashString(`pin:${postId}`);
  return { tilt: ((h % 9) - 4) * 0.8, pin: ["#c0392b", "#2c4a7a", "#d68a1c", "#1f6f5c"][h % 4] };
}

/** The sentence a screen reader hears for a string. */
export function describeThread(thread: Thread, posterOf: (id: number) => string): string {
  return `@${posterOf(thread.from)}'s post and @${posterOf(thread.to)}'s post: ${thread.because}`;
}
