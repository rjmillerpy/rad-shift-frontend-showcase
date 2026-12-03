import { FONTS, MAX_TILT_DEG, clipping, issueNumber, ransomNote } from "@/app/zine/clippings";

describe("clipping", () => {
  it("cuts the same post the same way every time, within the tilt limit", () => {
    expect(clipping({ id: 5 })).toEqual(clipping({ id: 5 }));
    for (let id = 1; id < 50; id++) {
      const c = clipping({ id });
      expect(Math.abs(c.tilt)).toBeLessThanOrEqual(MAX_TILT_DEG);
      expect(FONTS).toContain(c.font);
    }
  });

  it("varies from post to post", () => {
    const tilts = new Set(Array.from({ length: 20 }, (_, id) => clipping({ id }).tilt));
    expect(tilts.size).toBeGreaterThan(5);
  });
});

describe("ransomNote", () => {
  it("gives each letter of the title its own look", () => {
    const letters = ransomNote("RADZINE");
    expect(letters.map((l) => l.char).join("")).toBe("RADZINE");
    expect(new Set(letters.map((l) => `${l.font}${l.size}${l.inverted}`)).size).toBeGreaterThan(1);
  });
});

describe("issueNumber", () => {
  it("counts days from the first issue", () => {
    expect(issueNumber(new Date(2026, 0, 1, 9))).toBe(1);
    expect(issueNumber(new Date(2026, 0, 31, 22))).toBe(31);
  });
});
