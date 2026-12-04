import { SIGNS, bySign, glyphOf, isSign, posterSign, randomSignFor, signFromBirthday } from "@/app/astrology/signs";
import type { Post } from "@/types/post";

describe("randomSignFor", () => {
  it("gives a name the same sign always, whatever the case", () => {
    expect(randomSignFor("Alice")).toBe(randomSignFor("alice"));
    expect(SIGNS.map((s) => s.name)).toContain(randomSignFor("bob"));
  });

  it("spreads names across the zodiac", () => {
    expect(new Set(Array.from({ length: 200 }, (_, i) => randomSignFor(`user${i}`))).size).toBe(12);
  });
});

describe("signFromBirthday", () => {
  it.each([
    [1, 1, "Capricorn"], [1, 19, "Capricorn"], [1, 20, "Aquarius"], [2, 18, "Aquarius"], [2, 19, "Pisces"],
    [2, 29, "Pisces"], [3, 20, "Pisces"], [3, 21, "Aries"], [4, 19, "Aries"], [4, 20, "Taurus"],
    [5, 21, "Gemini"], [6, 21, "Cancer"], [7, 22, "Cancer"], [7, 23, "Leo"], [8, 23, "Virgo"],
    [9, 23, "Libra"], [10, 23, "Scorpio"], [11, 21, "Scorpio"], [11, 22, "Sagittarius"],
    [12, 21, "Sagittarius"], [12, 22, "Capricorn"], [12, 31, "Capricorn"],
  ])("month %i day %i is %s", (month, day, sign) => {
    expect(signFromBirthday(month, day)).toBe(sign);
  });

  it.each([[0, 1], [13, 1], [2, 30], [4, 31], [6, 0], [1.5, 2], [Number.NaN, 3]])("month %s day %s is no date", (month, day) => {
    expect(signFromBirthday(month, day)).toBeNull();
  });
});

describe("posterSign", () => {
  it("uses the poster's own choice", () => {
    expect(posterSign({ username: "a", zodiac_sign: "Leo" })).toBe("Leo");
  });

  it("falls back to the random sign when there's no choice, or a choice it doesn't know", () => {
    expect(posterSign({ username: "a" })).toBe(randomSignFor("a"));
    expect(posterSign({ username: "a", zodiac_sign: null })).toBe(randomSignFor("a"));
    expect(posterSign({ username: "a", zodiac_sign: "Ophiuchus" })).toBe(randomSignFor("a"));
  });
});

describe("bySign", () => {
  it("files every post under its poster's sign, in feed order, with all twelve present", () => {
    const posts = [{ id: 1, username: "a" }, { id: 2, username: "b" }, { id: 3, username: "a" }] as Post[];
    const groups = bySign(posts);
    expect(groups.size).toBe(12);
    const a = randomSignFor("a");
    expect(groups.get(a)!.map((p) => p.id)).toEqual(a === randomSignFor("b") ? [1, 2, 3] : [1, 3]);
  });

  it("files a poster who chose a sign under it", () => {
    const groups = bySign([{ id: 1, username: "a", zodiac_sign: "Virgo" }] as Post[]);
    expect(groups.get("Virgo")!.map((p) => p.id)).toEqual([1]);
  });
});

describe("isSign and glyphOf", () => {
  it("know the twelve", () => {
    expect(isSign("Leo")).toBe(true);
    expect(isSign("Ophiuchus")).toBe(false);
    expect(isSign(null)).toBe(false);
    expect(glyphOf("Leo")).toBe("♌");
  });
});
