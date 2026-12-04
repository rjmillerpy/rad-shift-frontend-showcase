import { AI_TAG, briefPost, briefText, isAiLabelled, quotedBrief, showsMedia, warningLabel } from "@/components/feedMode/postSafety";
import type { Post } from "@/types/post";

const post = (overrides: Partial<Post> = {}) =>
  ({ id: 1, text: "the words", username: "u", likes: 0, reposts: 0, shares: 0, saves: 0, laughs: 0, unix_timestamp: 0,
    image_url: "https://x/p.jpg", image_urls: ["https://x/p.jpg"], video_url: "https://x/v.mp4", audio_url: null, ...overrides }) as Post;

describe("brief views of a post", () => {
  it("print the warning in place of a warned post's words, and none of its media", () => {
    const warned = post({ content_warning: "spiders" });
    expect(warningLabel(warned)).toBe("Content warning: spiders");
    expect(briefText(warned, "excerpt")).toBe("Content warning: spiders");
    expect(showsMedia(warned)).toBe(false);
  });

  it("print an unwarned post's words and media as they are", () => {
    expect(warningLabel(post())).toBeNull();
    expect(briefText(post(), "excerpt")).toBe("excerpt");
    expect(showsMedia(post())).toBe(true);
  });

  it("know an AI-labelled post", () => {
    expect(isAiLabelled(post({ ai_label: "moderator" }))).toBe(true);
    expect(isAiLabelled(post())).toBe(false);
  });
});

describe("briefPost", () => {
  it("strips a warned post to its warning", () => {
    const brief = briefPost(post({ content_warning: "gore", community_note: { id: 1, text: "n", source_url: null } }));
    expect(brief.text).toBe("Content warning: gore");
    expect([brief.image_url, brief.video_url, brief.community_note]).toEqual([null, null, null]);
    expect(brief.image_urls).toEqual([]);
    expect(brief.id).toBe(1);
  });

  it("tags an AI-labelled post's words", () => {
    expect(briefPost(post({ ai_label: "author" })).text).toBe(`[${AI_TAG}] the words`);
  });

  it("leaves an unlabelled post untouched", () => {
    const plain = post();
    expect(briefPost(plain)).toBe(plain);
  });
});

describe("quotedBrief", () => {
  it("shows a quoted post's words, its warning in their place, and its AI tag", () => {
    expect(quotedBrief({ text: "fine", content_warning: null, ai_label: null })).toBe("fine");
    expect(quotedBrief({ text: "Hidden words", content_warning: "spiders", ai_label: null })).toBe("Content warning: spiders");
    expect(quotedBrief({ text: "made", content_warning: null, ai_label: "author" })).toBe(`[${AI_TAG}] made`);
  });
});
