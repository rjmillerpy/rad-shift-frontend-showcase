/**
 * How Newspaper turns posts into a front page. Pure functions: the page
 * (page.tsx) only draws what these return.
 */
import type { Post } from "@/types/post";

export const HEADLINE_CHARS = 90;
/** How far down the feed the lead story may come from, to find one with a picture. */
export const LEAD_SEARCH = 5;
export const SECONDARY_STORIES = 2;

export interface Story {
  post: Post;
  headline: string;
  /** The rest of the post after the headline; empty when the headline is all of it. */
  body: string;
  section: string | null;
}

export interface FrontPage {
  lead: Story;
  secondary: Story[];
  columns: Story[];
}

function hasPicture(post: Post): boolean {
  return Boolean(post.image_url || (post.image_urls && post.image_urls.length > 0));
}

/** The post's first sentence or line, cut at a word to fit a headline. */
export function splitHeadline(text: string): { headline: string; body: string } {
  const clean = text.trim();
  const firstLine = clean.split("\n")[0];
  const sentence = /^(.+?[.!?])(\s|$)/.exec(firstLine);
  let headline = sentence ? sentence[1] : firstLine;
  if (headline.length > HEADLINE_CHARS) {
    const cut = headline.slice(0, HEADLINE_CHARS);
    const space = cut.lastIndexOf(" ");
    headline = (space > HEADLINE_CHARS / 2 ? cut.slice(0, space) : cut) + "…";
    return { headline, body: clean };
  }
  return { headline, body: clean.slice(headline.length).trim() };
}

/** The section a story runs under: its first tag, if it has one. */
export function sectionOf(post: Post): string | null {
  const tag = post.post_metadata?.tags?.[0];
  return tag ? tag.replace(/^#/, "") : null;
}

export function story(post: Post): Story {
  return { post, ...splitHeadline(post.text), section: sectionOf(post) };
}

/** The lead (the first post with a picture near the top, else the top post), two below it, the rest in columns. */
export function frontPage(posts: Post[]): FrontPage | null {
  if (posts.length === 0) return null;
  const pictured = posts.slice(0, LEAD_SEARCH).findIndex(hasPicture);
  const leadIndex = pictured >= 0 ? pictured : 0;
  const rest = posts.filter((_, i) => i !== leadIndex);
  return {
    lead: story(posts[leadIndex]),
    secondary: rest.slice(0, SECONDARY_STORIES).map(story),
    columns: rest.slice(SECONDARY_STORIES).map(story),
  };
}

/** "Wednesday, December 3, 2026": the front page's date line, in the reader's own calendar. */
export function dateline(now: Date): string {
  return now.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric" });
}
