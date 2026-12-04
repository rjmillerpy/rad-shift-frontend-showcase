/**
 * Garden: each post is a plant. Its kind comes from the post; how far it has
 * grown comes from how people took to it (likes, reposts, replies, saves)
 * and, for a post nobody has touched yet, its age. Pure.
 */
import { pickFor } from "@/components/feedMode/seeded";
import type { Post } from "@/types/post";

export const SPECIES = [
  { name: "Tulip", bloom: "🌷" }, { name: "Sunflower", bloom: "🌻" }, { name: "Rose", bloom: "🌹" },
  { name: "Hibiscus", bloom: "🌺" }, { name: "Blossom", bloom: "🌸" }, { name: "Daisy", bloom: "🌼" },
] as const;
export type Species = (typeof SPECIES)[number];

export const STAGES = ["Seed", "Sprout", "Bud", "Bloom", "Tree"] as const;
export type Stage = (typeof STAGES)[number];

const DAY_SECONDS = 86_400;
/** The care a plant needs to reach each stage after Sprout. */
const BUD_AT = 2;
const BLOOM_AT = 6;
const TREE_AT = 20;

export function careOf(post: Pick<Post, "likes" | "reposts" | "saves" | "replies_count">): number {
  return (post.likes ?? 0) + 2 * (post.reposts ?? 0) + (post.saves ?? 0) + (post.replies_count ?? 0);
}

export function stageOf(post: Pick<Post, "likes" | "reposts" | "saves" | "replies_count" | "unix_timestamp">, nowSeconds: number): Stage {
  const care = careOf(post);
  if (care >= TREE_AT) return "Tree";
  if (care >= BLOOM_AT) return "Bloom";
  if (care >= BUD_AT) return "Bud";
  if (care === 0 && nowSeconds - post.unix_timestamp < DAY_SECONDS) return "Seed";
  return "Sprout";
}

export function speciesOf(postId: number): Species {
  return pickFor(`plant:${postId}`, SPECIES);
}

/** What the plant looks like at its stage. */
export function glyphOf(species: Species, stage: Stage): string {
  return { Seed: "🌰", Sprout: "🌱", Bud: "🌿", Bloom: species.bloom, Tree: "🌳" }[stage];
}
