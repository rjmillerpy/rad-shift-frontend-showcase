/**
 * Doomscroll Dungeon: the feed as a dungeon you descend one room (one post)
 * at a time. Every REST_EVERY rooms there is a safe room that says how far
 * you've come and offers the way out: the dungeon is about noticing the
 * scroll, not feeding it. Pure.
 */
import { pickFor } from "@/components/feedMode/seeded";
import type { Post } from "@/types/post";

export const REST_EVERY = 10;
/** Fetch more posts when the reader is this close to the last room. */
export const DIG_AHEAD = 3;

const ADJECTIVES = ["Damp", "Echoing", "Flickering", "Narrow", "Forgotten", "Mossy", "Crooked", "Silent", "Dusty", "Glowing"];
const ROOMS = ["Cellar", "Hall", "Crypt", "Passage", "Vault", "Chamber", "Gallery", "Well", "Library", "Armoury"];

export type Step = { kind: "room"; postIndex: number } | { kind: "rest"; read: number };

/** What is at a step: a post's room, or a safe room after every REST_EVERY posts. */
export function stepAt(step: number): Step {
  const block = REST_EVERY + 1;
  if ((step + 1) % block === 0) return { kind: "rest", read: ((step + 1) / block) * REST_EVERY };
  return { kind: "room", postIndex: step - Math.floor(step / block) };
}

/** How many steps the posts make, safe rooms included. */
export function stepCount(postCount: number): number {
  return postCount + Math.floor(postCount / REST_EVERY);
}

export function roomName(postId: number): string {
  return `The ${pickFor(`adj:${postId}`, ADJECTIVES)} ${pickFor(`room:${postId}`, ROOMS)}`;
}

/** A post the community flagged as slop has a goblin in it. */
export function lurker(post: Pick<Post, "slop_count">): string | null {
  return (post.slop_count ?? 0) > 0 ? "A slop goblin lurks in the corner." : null;
}

export function deeper(step: number, postCount: number): number {
  return Math.min(step + 1, Math.max(stepCount(postCount) - 1, 0));
}

export function back(step: number): number {
  return Math.max(step - 1, 0);
}

export function needsDigging(step: number, postCount: number, hasMore: boolean): boolean {
  return hasMore && stepCount(postCount) - step <= DIG_AHEAD;
}
