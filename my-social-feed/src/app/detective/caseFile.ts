/**
 * Detective: today's case is a post with its poster hidden. Three suspects,
 * the poster and two others from the feed, each come with their other posts
 * as statements; the reader names who wrote it. Pure and seeded by the day,
 * so the case holds all day.
 *
 * A post with a content warning is never the mystery or a statement: a case
 * shows words in the open, and a warned post's words wait behind its cover.
 */
import { hashString, seededRandom } from "@/components/feedMode/seeded";
import type { Post } from "@/types/post";

export const SUSPECT_COUNT = 3;
/** How many feed posts a case is drawn from (the tab and Amble's town alike). */
export const CASE_FEED_SIZE = 30;
export const STATEMENTS_EACH = 2;
const NOUNS = ["Missing Teaspoon", "Midnight Post", "Borrowed Umbrella", "Quiet Neighbour", "Second Coffee", "Locked Mailbox", "Open Window", "Lost Glove"];

export interface Case {
  title: string;
  number: number;
  mystery: Post;
  culprit: string;
  suspects: string[];
  statements: Record<string, Post[]>;
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Today's case from the feed, or null when fewer than three people have posted openly. */
export function buildCase(posts: readonly Post[], day: string): Case | null {
  const open = posts.filter((p) => !p.content_warning);
  const posters = [...new Set(open.map((p) => p.username))];
  if (posters.length < SUSPECT_COUNT) return null;

  const random = seededRandom(hashString(`case:${day}`));
  const mystery = open[Math.floor(random() * open.length)];
  const others = shuffled(posters.filter((u) => u !== mystery.username), random).slice(0, SUSPECT_COUNT - 1);
  const suspects = shuffled([mystery.username, ...others], random);
  const statements = Object.fromEntries(
    suspects.map((u) => [u, open.filter((p) => p.username === u && p.id !== mystery.id).slice(0, STATEMENTS_EACH)]),
  );
  return {
    title: `The Case of the ${NOUNS[hashString(`title:${day}`) % NOUNS.length]}`,
    number: (hashString(`number:${day}`) % 900) + 100,
    mystery,
    culprit: mystery.username,
    suspects,
    statements,
  };
}
