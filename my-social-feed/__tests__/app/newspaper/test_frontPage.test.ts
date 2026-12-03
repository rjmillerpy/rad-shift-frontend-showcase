import { HEADLINE_CHARS, dateline, frontPage, sectionOf, splitHeadline } from "@/app/newspaper/frontPage";
import type { Post } from "@/types/post";

const post = (id: number, overrides: Partial<Post> = {}) =>
  ({ id, text: `Post ${id}.`, username: "u", likes: 0, reposts: 0, shares: 0, saves: 0, laughs: 0, unix_timestamp: 0, ...overrides }) as Post;

describe("splitHeadline", () => {
  it("makes the first sentence the headline and the rest the body", () => {
    expect(splitHeadline("Cats rule. They always have.")).toEqual({ headline: "Cats rule.", body: "They always have." });
  });

  it("uses the first line when there is no sentence end", () => {
    expect(splitHeadline("Big news\nmore below")).toEqual({ headline: "Big news", body: "more below" });
  });

  it("leaves no body when the post is one sentence", () => {
    expect(splitHeadline("  Just this!  ")).toEqual({ headline: "Just this!", body: "" });
  });

  it("cuts a long headline at a word and keeps the whole post as the body", () => {
    const text = "word ".repeat(40).trim();
    const { headline, body } = splitHeadline(text);
    expect(headline.length).toBeLessThanOrEqual(HEADLINE_CHARS + 1);
    expect(headline.endsWith("word…")).toBe(true);
    expect(body).toBe(text);
  });
});

describe("sectionOf", () => {
  it("is the first tag without its #", () => {
    expect(sectionOf(post(1, { post_metadata: { tags: ["#knitting", "cats"] } }))).toBe("knitting");
  });

  it("is null for an untagged post", () => {
    expect(sectionOf(post(1))).toBeNull();
  });
});

describe("frontPage", () => {
  it("leads with the first post with a picture near the top", () => {
    const posts = [post(1), post(2), post(3, { image_url: "https://x/p.jpg" }), post(4), post(5)];
    const page = frontPage(posts)!;
    expect(page.lead.post.id).toBe(3);
    expect(page.secondary.map((s) => s.post.id)).toEqual([1, 2]);
    expect(page.columns.map((s) => s.post.id)).toEqual([4, 5]);
  });

  it("leads with the top post when none near the top has a picture", () => {
    const posts = [1, 2, 3, 4, 5, 6].map((id) => post(id, id === 6 ? { image_urls: ["https://x/p.jpg"] } : {}));
    expect(frontPage(posts)!.lead.post.id).toBe(1);
  });

  it("prints every post exactly once", () => {
    const posts = [1, 2, 3, 4, 5, 6, 7].map((id) => post(id));
    const page = frontPage(posts)!;
    const ids = [page.lead, ...page.secondary, ...page.columns].map((s) => s.post.id).sort((a, b) => a - b);
    expect(ids).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it("is null for an empty feed", () => {
    expect(frontPage([])).toBeNull();
  });
});

describe("dateline", () => {
  it("spells out the weekday and the date", () => {
    const text = dateline(new Date(2026, 11, 3, 12));
    expect(text).toMatch(/2026/);
    expect(text).toMatch(/Thursday|Wednesday/); // the reader's locale and zone decide the wording
  });
});
