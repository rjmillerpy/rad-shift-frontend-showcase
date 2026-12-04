import { STATEMENTS_EACH, SUSPECT_COUNT, buildCase } from "@/app/detective/caseFile";
import type { Post } from "@/types/post";

const post = (id: number, username: string, extra: Partial<Post> = {}) => ({ id, username, text: `post ${id}`, ...extra }) as Post;
const FEED = [post(1, "a"), post(2, "b"), post(3, "c"), post(4, "a"), post(5, "b"), post(6, "d"), post(7, "a"), post(8, "a")];

describe("buildCase", () => {
  it("needs three people posting openly", () => {
    expect(buildCase([post(1, "a"), post(2, "b")], "2026-12-04")).toBeNull();
    expect(buildCase([post(1, "a"), post(2, "b"), post(3, "c", { content_warning: "x" })], "2026-12-04")).toBeNull();
  });

  it("hides a post's poster among three distinct suspects", () => {
    const c = buildCase(FEED, "2026-12-04")!;
    expect(c.suspects).toHaveLength(SUSPECT_COUNT);
    expect(new Set(c.suspects).size).toBe(SUSPECT_COUNT);
    expect(c.suspects).toContain(c.culprit);
    expect(c.culprit).toBe(c.mystery.username);
  });

  it("files each suspect's other posts as statements, never the mystery itself", () => {
    const c = buildCase(FEED, "2026-12-04")!;
    for (const s of c.suspects) {
      expect(c.statements[s].length).toBeLessThanOrEqual(STATEMENTS_EACH);
      expect(c.statements[s].every((p) => p.username === s && p.id !== c.mystery.id)).toBe(true);
    }
  });

  it("is the same case all day, and can differ the next", () => {
    expect(buildCase(FEED, "2026-12-04")).toEqual(buildCase(FEED, "2026-12-04"));
    const days = Array.from({ length: 20 }, (_, i) => buildCase(FEED, `2026-12-${i + 1}`)!.mystery.id);
    expect(new Set(days).size).toBeGreaterThan(1);
  });

  it("never uses a warned post as the mystery or a statement", () => {
    const warned = FEED.map((p) => (p.username === "a" ? { ...p, content_warning: "x" } : p));
    warned.push(post(9, "e"));
    for (let d = 1; d <= 20; d++) {
      const c = buildCase(warned, `2026-12-${d}`)!;
      expect(c.mystery.content_warning).toBeFalsy();
      expect(Object.values(c.statements).flat().some((p) => p.content_warning)).toBe(false);
    }
  });
});
