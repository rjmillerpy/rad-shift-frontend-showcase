/**
 * Phase 2's safety labels, for the places a mode shows a post in brief:
 * list rows, tiles, tooltips, breadcrumbs, spreadsheet cells. A full post
 * view uses WarningCover, AiLabelBadge and CommunityNote instead.
 *
 * In brief, a post with a content warning shows the warning in place of
 * its words and none of its media; opening it offers the reveal.
 */
import type { Post } from "@/types/post";

type Labelled = Pick<Post, "content_warning" | "ai_label">;

/** Site copy shared by plain-text and React brief views. */
export const WARNING_PREFIX = "content warning:";

/** "content warning: …" for a post that has one, else null. */
export function warningLabel(post: Labelled): string | null {
  return post.content_warning ? `${WARNING_PREFIX} ${post.content_warning}` : null;
}

/** What a brief view may print for the post: its words (or the given excerpt), or its warning. */
export function briefText(post: Labelled, text: string): string {
  return warningLabel(post) ?? text;
}

/** Whether a brief view may show the post's pictures, video or sound. */
export function showsMedia(post: Labelled): boolean {
  return !post.content_warning;
}

/** The short tag a brief view puts on a post labelled as made with AI. */
export const AI_TAG = "AI-generated";

export function isAiLabelled(post: Labelled): boolean {
  return Boolean(post.ai_label);
}

/**
 * What a quote of another post shows (a brief view everywhere it appears):
 * a warned post's warning in place of its words, an AI-labelled post's tag.
 * Opening the quoted post (its own page) offers the reveal.
 */
export function quotedBrief(quoted: Labelled & Pick<Post, "text">): string {
  const tagged = isAiLabelled(quoted) ? `[${AI_TAG}] ` : "";
  return tagged + briefText(quoted, quoted.text);
}

/**
 * The post as a mode with no reveal of its own may draw it: a warned post's
 * words become its warning and its media is dropped; an AI-labelled post's
 * words carry the tag. Opening the post (its own page) offers the reveal.
 * For modes that hand posts to many drawing pieces (Bubbles, Amble), applied
 * once where the posts arrive.
 */
export function briefPost<T extends Post>(post: T): T {
  const tagged = isAiLabelled(post) ? `[${AI_TAG}] ` : "";
  if (!post.content_warning) return tagged ? { ...post, text: tagged + post.text } : post;
  return {
    ...post,
    text: tagged + warningLabel(post),
    image_url: null,
    image_urls: [],
    image_variants: null,
    video_url: null,
    audio_url: null,
    document_urls: null,
    community_note: null,
  };
}
