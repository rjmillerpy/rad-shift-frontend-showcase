import { SIGNS, bySign, isSign, signOf } from "@/app/astrology/signs";
import type { Post } from "@/types/post";

describe("signOf", () => {
  it("gives a poster the same sign always, whatever the case", () => {
    expect(signOf("Alice")).toBe(signOf("alice"));
    expect(SIGNS.map((s) => s.name)).toContain(signOf("bob"));
  });

  it("spreads posters across the zodiac", () => {
    expect(new Set(Array.from({ length: 200 }, (_, i) => signOf(`user${i}`))).size).toBe(12);
  });
});

describe("bySign", () => {
  it("files every post under its poster's sign, in feed order, with all twelve present", () => {
    const posts = [{ id: 1, username: "a" }, { id: 2, username: "b" }, { id: 3, username: "a" }] as Post[];
    const groups = bySign(posts);
    expect(groups.size).toBe(12);
    expect(groups.get(signOf("a"))!.map((p) => p.id)).toEqual(signOf("a") === signOf("b") ? [1, 2, 3] : [1, 3]);
  });
});

describe("isSign", () => {
  it("knows the twelve names", () => {
    expect(isSign("Leo")).toBe(true);
    expect(isSign("Ophiuchus")).toBe(false);
    expect(isSign(null)).toBe(false);
  });
});
