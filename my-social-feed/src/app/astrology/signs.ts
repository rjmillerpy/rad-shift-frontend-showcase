/**
 * Astrology: every poster is given a sign (at random, from their username:
 * nobody's birthday is known or asked for), and each sign's reading today
 * is the top post from someone under it. Pure; for fun.
 */
import { pickFor } from "@/components/feedMode/seeded";
import type { Post } from "@/types/post";

export const SIGNS = [
  { name: "Aries", glyph: "♈" }, { name: "Taurus", glyph: "♉" }, { name: "Gemini", glyph: "♊" },
  { name: "Cancer", glyph: "♋" }, { name: "Leo", glyph: "♌" }, { name: "Virgo", glyph: "♍" },
  { name: "Libra", glyph: "♎" }, { name: "Scorpio", glyph: "♏" }, { name: "Sagittarius", glyph: "♐" },
  { name: "Capricorn", glyph: "♑" }, { name: "Aquarius", glyph: "♒" }, { name: "Pisces", glyph: "♓" },
] as const;
export type SignName = (typeof SIGNS)[number]["name"];
export const SIGN_KEY = "astrology_sign";

/** The sign a poster writes under: the same for the same username, always. */
export function signOf(username: string): SignName {
  return pickFor(`sign:${username.toLowerCase()}`, SIGNS).name;
}

/** Each sign's posts, in feed order. Every sign is present, even with none. */
export function bySign(posts: readonly Post[]): Map<SignName, Post[]> {
  const groups = new Map<SignName, Post[]>(SIGNS.map((s) => [s.name, []]));
  for (const post of posts) groups.get(signOf(post.username))!.push(post);
  return groups;
}

export function isSign(value: string | null): value is SignName {
  return SIGNS.some((s) => s.name === value);
}
