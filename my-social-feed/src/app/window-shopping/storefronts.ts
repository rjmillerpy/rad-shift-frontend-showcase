/**
 * Window Shopping: each post is a shop window on one street. The shop's
 * trade comes from what the post talks about, its name from the poster, its
 * awning from the post. Pure; the same post always gets the same shop.
 */
import { pickFor } from "@/components/feedMode/seeded";
import type { Post } from "@/types/post";

export interface Trade { name: string; words: readonly string[] }

/** What a shop sells, and the words in a post that put it in that trade. The last is the catch-all. */
export const TRADES: readonly Trade[] = [
  { name: "Books", words: ["book", "books", "read", "reading", "novel", "library", "poem", "poetry"] },
  { name: "Records", words: ["music", "song", "songs", "album", "band", "vinyl", "record", "playlist", "concert"] },
  { name: "Bakery", words: ["bake", "baking", "bread", "cake", "coffee", "food", "cook", "cooking", "recipe", "lunch", "dinner"] },
  { name: "Flowers", words: ["flower", "flowers", "garden", "plant", "plants", "spring", "bloom"] },
  { name: "Hardware", words: ["tool", "tools", "build", "built", "fix", "diy", "wood", "repair", "code"] },
  { name: "Gallery", words: ["art", "photo", "photos", "photography", "paint", "painting", "draw", "drawing", "design"] },
  { name: "Outfitters", words: ["travel", "trip", "hike", "hiking", "outdoors", "camp", "camping", "beach", "run", "running"] },
  { name: "Games", words: ["game", "games", "gaming", "play", "played", "puzzle", "chess"] },
  { name: "General Store", words: [] },
];

export const AWNINGS = [
  { stripe: "#c0392b", base: "#f4efe4" }, { stripe: "#1f6f5c", base: "#f4efe4" }, { stripe: "#2c4a7a", base: "#f0e6cf" },
  { stripe: "#d68a1c", base: "#fff6e2" }, { stripe: "#6b3f7a", base: "#f4efe4" }, { stripe: "#3b3b3b", base: "#e9e2cf" },
] as const;

export interface Storefront {
  shopName: string;
  trade: string;
  awning: (typeof AWNINGS)[number];
}

const wordsOf = (text: string): Set<string> => new Set(text.toLowerCase().match(/[a-z]+/g) ?? []);

/** The trade of the first kind whose words the post uses most, ties to the earlier; else the catch-all. */
export function tradeOf(text: string): string {
  const words = wordsOf(text);
  let best = TRADES[TRADES.length - 1];
  let bestHits = 0;
  for (const trade of TRADES) {
    const hits = trade.words.filter((w) => words.has(w)).length;
    if (hits > bestHits) { best = trade; bestHits = hits; }
  }
  return best.name;
}

/** "Ada's Books": the poster's name, capitalised, and the trade. */
export function shopNameFor(username: string, trade: string): string {
  const name = username.charAt(0).toUpperCase() + username.slice(1);
  return `${name}'s ${trade}`;
}

/**
 * The storefront for a post. A post with a content warning is filed under
 * the catch-all trade, so its words never leak into the shop's name.
 */
export function storefront(post: Pick<Post, "id" | "username" | "text" | "content_warning">): Storefront {
  const trade = post.content_warning ? TRADES[TRADES.length - 1].name : tradeOf(post.text);
  return { shopName: shopNameFor(post.username, trade), trade, awning: pickFor(`awning:${post.id}`, AWNINGS) };
}
