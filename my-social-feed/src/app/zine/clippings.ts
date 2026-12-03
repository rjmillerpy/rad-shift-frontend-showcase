/** How Zine cuts each post out: pure, so the same post always lands the same way. */
import { hashString, seededRandom } from "@/components/feedMode/seeded";
import type { Post } from "@/types/post";

export const MAX_TILT_DEG = 3;
export const FONTS = ['"Courier New", monospace', "Georgia, serif", "Impact, sans-serif", '"Trebuchet MS", sans-serif'] as const;
/** The first issue: Zine numbers its issues by days since. */
export const FIRST_ISSUE = new Date(2026, 0, 1);

export interface Clipping {
  tilt: number;
  taped: boolean;
  font: string;
  /** Black-on-white or white-on-black, like a photocopied scrap. */
  inverted: boolean;
}

export function clipping(post: Pick<Post, "id">): Clipping {
  const random = seededRandom(hashString(`zine:${post.id}`));
  return {
    tilt: Math.round((random() * 2 - 1) * MAX_TILT_DEG * 10) / 10,
    taped: random() < 0.6,
    font: FONTS[Math.floor(random() * FONTS.length)],
    inverted: random() < 0.15,
  };
}

/** One letter of a ransom-note title: its own font, size and paper. */
export interface RansomLetter {
  char: string;
  font: string;
  size: number;
  inverted: boolean;
}

export function ransomNote(title: string): RansomLetter[] {
  const random = seededRandom(hashString(`ransom:${title}`));
  return [...title].map((char) => ({
    char,
    font: FONTS[Math.floor(random() * FONTS.length)],
    size: 26 + Math.floor(random() * 14),
    inverted: random() < 0.4,
  }));
}

/** Today's issue number, counting from the first issue. */
export function issueNumber(now: Date): number {
  const day = 24 * 60 * 60 * 1000;
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.max(1, Math.round((today.getTime() - FIRST_ISSUE.getTime()) / day) + 1);
}
