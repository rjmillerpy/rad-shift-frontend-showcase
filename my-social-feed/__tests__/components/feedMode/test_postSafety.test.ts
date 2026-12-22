import { AI_TAG, briefPost, briefText, isAiLabelled, quotedBrief, showsMedia, warningLabel } from "@/components/feedMode/postSafety";
import type { Post } from "@/types/post";

const post = (overrides: Partial<Post> = {}) =>
  ({ id: 1, text: "the words", username: "u", likes: 0, reposts: 0, shares: 0, saves: 0, laughs: 0, unix_timestamp: 0,
    image_url: "https://x/p.jpg", image_urls: ["https://x/p.jpg"], video_url: "https://x/v.mp4", audio_url: null, ...overrides }) as Post;

describe("brief views of a post", () => {
  it("print the warning in place of a warned post's words, and none of its media", () => {
    const warned = post({ content_warning: "Spiders!" });
    expect(warningLabel(warned)).toBe("content warning: Spiders!");
    expect(briefText(warned, "excerpt")).toBe("content warning: Spiders!");
    expect(showsMedia(warned)).toBe(false);
  });

  it("print an unwarned post's words and media as they are", () => {
    expect(warningLabel(post())).toBeNull();
    expect(briefText(post(), "Hello There")).toBe("Hello There");
    expect(showsMedia(post())).toBe(true);
  });

  it("know an AI-labelled post", () => {
    expect(AI_TAG).toBe("AI-generated");
    expect(isAiLabelled(post({ ai_label: "moderator" }))).toBe(true);
    expect(isAiLabelled(post())).toBe(false);
  });

  it("preserve case-sensitive text inside a warning", () => {
    const warning = "SPOILERS for @BookClub https://example.com/AbC";
    expect(warningLabel(post({ content_warning: warning })))
      .toBe("content warning: SPOILERS for @BookClub https://example.com/AbC");
  });
});

describe("briefPost", () => {
  it("strips a warned post to its warning", () => {
    const brief = briefPost(post({ content_warning: "Gore", community_note: { id: 1, text: "n", source_url: null } }));
    expect(brief.text).toBe("content warning: Gore");
    expect([brief.image_url, brief.video_url, brief.community_note]).toEqual([null, null, null]);
    expect(brief.image_urls).toEqual([]);
    expect(brief.id).toBe(1);
  });

  it("tags an AI-labelled post's words", () => {
    expect(briefPost(post({ ai_label: "author", text: "Hello There" })).text)
      .toBe("[AI-generated] Hello There");
  });

  it("keeps the AI acronym and the author's warning in their own case", () => {
    const brief = briefPost(post({
      text: "Hidden Words",
      content_warning: "TV SPOILERS",
      ai_label: "moderator",
    }));
    expect(brief.text).toBe("[AI-generated] content warning: TV SPOILERS");
    expect(brief.text).not.toContain("Hidden Words");
    expect(brief.content_warning).toBe("TV SPOILERS");
  });

  it("leaves an unlabelled post untouched", () => {
    const plain = post();
    expect(briefPost(plain)).toBe(plain);
  });
});

describe("quotedBrief", () => {
  it("shows a quoted post's words, its warning in their place, and its AI tag", () => {
    expect(quotedBrief({ text: "Fine", content_warning: null, ai_label: null })).toBe("Fine");
    expect(quotedBrief({ text: "Hidden words", content_warning: "Spiders", ai_label: null }))
      .toBe("content warning: Spiders");
    expect(quotedBrief({ text: "Made", content_warning: null, ai_label: "author" }))
      .toBe("[AI-generated] Made");
  });

  it("combines the tag and warning without changing the author's case", () => {
    expect(quotedBrief({ text: "Hidden words", content_warning: "Big Spiders", ai_label: "author" }))
      .toBe("[AI-generated] content warning: Big Spiders");
  });
});
