import { hashString, localDay, pickFor, seededRandom } from "@/components/feedMode/seeded";

describe("seeded helpers", () => {
  it("hash the same text the same way, and different text differently", () => {
    expect(hashString("abc")).toBe(hashString("abc"));
    expect(hashString("abc")).not.toBe(hashString("abd"));
  });

  it("give the same sequence for the same seed, inside [0, 1)", () => {
    const a = seededRandom(7), b = seededRandom(7);
    const seq = Array.from({ length: 20 }, () => a());
    expect(seq).toEqual(Array.from({ length: 20 }, () => b()));
    expect(seq.every((n) => n >= 0 && n < 1)).toBe(true);
  });

  it("pick the same item for the same key", () => {
    expect(pickFor("k", [1, 2, 3])).toBe(pickFor("k", [1, 2, 3]));
  });

  it("name the reader's local day", () => {
    expect(localDay(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
});
