import { needsMoreQueue, playsAudio, script } from "@/app/radio/broadcast";

const post = (o = {}) => ({ username: "ana", text: "Good morning", content_warning: null, ai_label: null, audio_url: null, ...o });

describe("script", () => {
  it("reads who posted and what they said", () => {
    expect(script(post())).toBe("ana says: Good morning");
  });

  it("never reads a warned post, only its warning", () => {
    const spoken = script(post({ content_warning: "violence", text: "graphic words" }));
    expect(spoken).toBe("Skipping a post from ana with a content warning: violence.");
    expect(spoken).not.toContain("graphic");
  });

  it("says when a post is labelled as made with AI", () => {
    expect(script(post({ ai_label: "author" }))).toMatch(/labelled as made with AI\.$/);
  });
});

describe("playsAudio", () => {
  it("plays a post's own sound, but never a warned post's", () => {
    expect(playsAudio(post({ audio_url: "a.mp3" }))).toBe(true);
    expect(playsAudio(post({ audio_url: "a.mp3", content_warning: "loud" }))).toBe(false);
    expect(playsAudio(post())).toBe(false);
  });
});

describe("needsMoreQueue", () => {
  it("queues the next page near the end", () => {
    expect(needsMoreQueue(8, 10, true)).toBe(true);
    expect(needsMoreQueue(1, 10, true)).toBe(false);
    expect(needsMoreQueue(9, 10, false)).toBe(false);
  });
});
