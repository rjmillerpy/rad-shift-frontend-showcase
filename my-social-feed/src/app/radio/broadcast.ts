/**
 * Radio: what the announcer says for each post. Pure. Speech is the
 * browser's own (speechSynthesis): free, and nothing leaves the device.
 */
import type { Post } from "@/types/post";

export const STATION = "RadShift FM";
export const FREQUENCY = "101.7";
/** Queue the next page when this few posts are left to play. */
export const QUEUE_AHEAD = 3;

type Spoken = Pick<Post, "username" | "text" | "content_warning" | "ai_label" | "audio_url">;

/**
 * The words read out for a post. A post with a content warning is never
 * read: only who posted it and its warning, then the radio moves on.
 */
export function script(post: Spoken): string {
  if (post.content_warning) {
    return `Skipping a post from ${post.username} with a content warning: ${post.content_warning}.`;
  }
  const label = post.ai_label ? " This post is labelled as made with AI." : "";
  return `${post.username} says: ${post.text}${label}`;
}

/** Whether to play the post's own sound after the announcement. */
export function playsAudio(post: Spoken): boolean {
  return Boolean(post.audio_url) && !post.content_warning;
}

export function needsMoreQueue(index: number, count: number, hasMore: boolean): boolean {
  return hasMore && count - 1 - index < QUEUE_AHEAD;
}
