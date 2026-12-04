/**
 * Astrology: every poster has a sign, the one they chose on their profile or,
 * if they didn't, one picked at random from their username. Each sign's
 * reading today is the top post from someone under it. Pure; for fun.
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
/** This device's copy of the reader's chosen sign. */
export const SIGN_KEY = "astrology_sign";
/** The sign picked at random for a signed-out reader, kept so it doesn't change. */
export const RANDOM_SIGN_KEY = "astrology_random_sign";

/**
 * The first day of each sign (tropical dates), in calendar order from
 * Capricorn's start in late December back round. [month 1-12, day, sign].
 */
const STARTS: readonly (readonly [number, number, SignName])[] = [
  [1, 20, "Aquarius"], [2, 19, "Pisces"], [3, 21, "Aries"], [4, 20, "Taurus"],
  [5, 21, "Gemini"], [6, 21, "Cancer"], [7, 23, "Leo"], [8, 23, "Virgo"],
  [9, 23, "Libra"], [10, 23, "Scorpio"], [11, 22, "Sagittarius"], [12, 22, "Capricorn"],
];
const DAYS_IN_MONTH = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

export function isSign(value: unknown): value is SignName {
  return SIGNS.some((s) => s.name === value);
}

export function glyphOf(sign: SignName): string {
  return SIGNS.find((s) => s.name === sign)!.glyph;
}

/** The sun sign for a birthday (month 1-12, day), or null if there's no such date. */
export function signFromBirthday(month: number, day: number): SignName | null {
  if (!Number.isInteger(month) || !Number.isInteger(day)) return null;
  if (month < 1 || month > 12 || day < 1 || day > DAYS_IN_MONTH[month - 1]) return null;
  let sign: SignName = "Capricorn"; // 1 to 19 January
  for (const [m, d, name] of STARTS) {
    if (month > m || (month === m && day >= d)) sign = name;
  }
  return sign;
}

/** A sign picked at random from a name: the same for the same name, always. */
export function randomSignFor(seed: string): SignName {
  return pickFor(`sign:${seed.toLowerCase()}`, SIGNS).name;
}

/** The sign a poster writes under: their own choice, else one picked from their username. */
export function posterSign(post: Pick<Post, "username" | "zodiac_sign">): SignName {
  return isSign(post.zodiac_sign) ? post.zodiac_sign : randomSignFor(post.username);
}

/** Each sign's posts, in feed order. Every sign is present, even with none. */
export function bySign(posts: readonly Post[]): Map<SignName, Post[]> {
  const groups = new Map<SignName, Post[]>(SIGNS.map((s) => [s.name, []]));
  for (const post of posts) groups.get(posterSign(post))!.push(post);
  return groups;
}
