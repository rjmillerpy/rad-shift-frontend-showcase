import { MAX_STRINGS, cluesOf, describeThread, pinStyle, threadsBetween } from "@/app/conspiracy/board";
import type { Post } from "@/types/post";

const post = (id: number, username: string, text: string, extra: Partial<Post> = {}) => ({ id, username, text, ...extra }) as Post;

describe("cluesOf", () => {
  it("collects hashtags, mentions and the poster, lower-cased, once each", () => {
    expect(cluesOf(post(1, "Ada", "#Cats and @bo and #cats"))).toEqual(["#cats", "@bo", "posted by @ada"]);
  });

  it("strings up a warned post by its poster only", () => {
    expect(cluesOf(post(1, "ada", "#secret", { content_warning: "x" }))).toEqual(["posted by @ada"]);
  });
});

describe("threadsBetween", () => {
  it("joins posts that share something, by the first thing they share", () => {
    const posts = [post(1, "a", "#rain today"), post(2, "b", "more #rain"), post(3, "c", "nothing"), post(4, "a", "hi")];
    expect(threadsBetween(posts)).toEqual([
      { from: 1, to: 2, because: "#rain" },
      { from: 1, to: 4, because: "posted by @a" },
    ]);
  });

  it("stops at MAX_STRINGS", () => {
    const posts = Array.from({ length: 12 }, (_, i) => post(i, "same", "x"));
    expect(threadsBetween(posts)).toHaveLength(MAX_STRINGS);
  });
});

describe("pinStyle and describeThread", () => {
  it("pins the same post the same way, tilted a little", () => {
    expect(pinStyle(5)).toEqual(pinStyle(5));
    expect(Math.abs(pinStyle(5).tilt)).toBeLessThanOrEqual(3.2);
  });

  it("reads a string aloud", () => {
    expect(describeThread({ from: 1, to: 2, because: "#rain" }, (id) => (id === 1 ? "a" : "b"))).toBe("@a's post and @b's post: #rain");
  });
});
