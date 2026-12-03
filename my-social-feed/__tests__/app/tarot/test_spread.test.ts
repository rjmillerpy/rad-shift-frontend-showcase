import { ARCANA, DRAW_FROM, POSITIONS, drawSpread } from "@/app/tarot/spread";
import type { Post } from "@/types/post";

const posts = Array.from({ length: 30 }, (_, i) => ({ id: i + 1, text: `p${i + 1}`, username: "u" }) as Post);

describe("drawSpread", () => {
  it("lays three different posts in Past, Present and Future, each with its own arcana", () => {
    const spread = drawSpread(posts, "2026-12-03");
    expect(spread.map((c) => c.position)).toEqual([...POSITIONS]);
    expect(new Set(spread.map((c) => c.post.id)).size).toBe(3);
    expect(new Set(spread.map((c) => c.arcana)).size).toBe(3);
    spread.forEach((c) => expect(ARCANA).toContain(c.arcana));
  });

  it("draws only from the top of the feed", () => {
    for (const day of ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"]) {
      drawSpread(posts, day).forEach((c) => expect(c.post.id).toBeLessThanOrEqual(DRAW_FROM));
    }
  });

  it("is the same all day and changes with the day", () => {
    const ids = (day: string) => drawSpread(posts, day).map((c) => `${c.post.id}${c.arcana}`).join();
    expect(ids("2026-12-03")).toBe(ids("2026-12-03"));
    expect(new Set(["2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"].map(ids)).size).toBeGreaterThan(1);
  });

  it("deals fewer cards from a short feed", () => {
    expect(drawSpread(posts.slice(0, 2), "2026-12-03")).toHaveLength(2);
    expect(drawSpread([], "2026-12-03")).toEqual([]);
  });
});
