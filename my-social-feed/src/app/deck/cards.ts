/** Deck of Cards: each post is a playing card, dealt one at a time. Pure. */
import { hashString } from "@/components/feedMode/seeded";
import type { Post } from "@/types/post";

export const SUITS = ["♠", "♥", "♦", "♣"] as const;
export const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"] as const;
/** Ask for more posts when this few cards are left in the hand. */
export const DEAL_AHEAD = 3;

export interface CardFace {
  suit: (typeof SUITS)[number];
  rank: (typeof RANKS)[number];
  red: boolean;
}

/** The same post is always the same card. */
export function cardFace(post: Pick<Post, "id">): CardFace {
  const h = hashString(`deck:${post.id}`);
  const suit = SUITS[h % SUITS.length];
  return { suit, rank: RANKS[Math.floor(h / SUITS.length) % RANKS.length], red: suit === "♥" || suit === "♦" };
}

/** The card after `index`, staying on the last one. */
export function nextCard(index: number, count: number): number {
  return Math.min(index + 1, Math.max(0, count - 1));
}

export function previousCard(index: number): number {
  return Math.max(0, index - 1);
}

/** Whether the hand is running low and the next page should be dealt. */
export function needsMore(index: number, count: number, hasMore: boolean): boolean {
  return hasMore && count - 1 - index < DEAL_AHEAD;
}
