/**
 * Tarot: a three-card spread drawn from the feed, new each day. Pure.
 * The card names are the traditional major arcana (public domain); no
 * deck's artwork is used. For fun: the draw is random, not a prediction.
 */
import { hashString, seededRandom } from "@/components/feedMode/seeded";
import type { Post } from "@/types/post";

export const ARCANA = [
  "The Fool", "The Magician", "The High Priestess", "The Empress", "The Emperor", "The Hierophant",
  "The Lovers", "The Chariot", "Strength", "The Hermit", "Wheel of Fortune", "Justice",
  "The Hanged Man", "Death", "Temperance", "The Devil", "The Tower", "The Star",
  "The Moon", "The Sun", "Judgement", "The World",
] as const;
export const POSITIONS = ["Past", "Present", "Future"] as const;
/** The spread is drawn from this many posts at the top of the feed. */
export const DRAW_FROM = 20;

export interface TarotCard {
  position: (typeof POSITIONS)[number];
  arcana: (typeof ARCANA)[number];
  post: Post;
}

/** Shuffle a copy of `items` with a seeded generator (Fisher-Yates). */
function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Today's spread: up to three different posts, each with a different arcana. Same day, same feed: same spread. */
export function drawSpread(posts: readonly Post[], day: string): TarotCard[] {
  const random = seededRandom(hashString(`tarot:${day}`));
  const drawn = shuffled(posts.slice(0, DRAW_FROM), random).slice(0, POSITIONS.length);
  const arcana = shuffled(ARCANA, random);
  return drawn.map((post, i) => ({ position: POSITIONS[i], arcana: arcana[i], post }));
}
