import api from "@/lib/api";
import { _resetReaderFeedForTests, readerFeed, slotsNeeded, toAmblePost } from "@/app/amble/systems/feedSlots";
import type { Post } from "@/types/post";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn() } }));
const mockedApi = api as jest.Mocked<typeof api>;

beforeEach(() => { jest.clearAllMocks(); _resetReaderFeedForTests(); });

describe("readerFeed", () => {
  it("reads the top of the reader's feed once per visit", async () => {
    mockedApi.get.mockResolvedValue({ data: { posts: [{ id: 1 }] } });
    expect(await readerFeed(8)).toEqual([{ id: 1 }]);
    await readerFeed(8);
    expect(mockedApi.get).toHaveBeenCalledTimes(1);
    expect(mockedApi.get).toHaveBeenCalledWith("/posts/algo", { params: { offset: 0, limit: 8 } });
  });

  it("tries again after a failed read", async () => {
    mockedApi.get.mockRejectedValueOnce(new Error("offline")).mockResolvedValue({ data: { posts: [] } });
    await expect(readerFeed(8)).rejects.toThrow("offline");
    expect(await readerFeed(8)).toEqual([]);
  });
});

describe("slotsNeeded", () => {
  it("is one past the deepest slot, or none", () => {
    expect(slotsNeeded({ a: 0, b: 7 })).toBe(8);
    expect(slotsNeeded({})).toBe(0);
  });
});

describe("toAmblePost", () => {
  it("carries the words, counts and safety labels across", () => {
    const post = { id: 3, username: "ada", text: "hi", unix_timestamp: 5, likes: 2, reposts: 1, saves: 0, liked_by_me: true,
      content_warning: "spiders", ai_label: "author", community_note: { id: 1, text: "n", source_url: null } } as Post;
    expect(toAmblePost(post)).toEqual({ id: 3, author: "ada", text: "hi", unix_timestamp: 5, likes: 2, reposts: 1, saves: 0,
      liked_by_me: true, reposted_by_me: false, content_warning: "spiders", ai_label: "author", community_note: { id: 1, text: "n", source_url: null } });
  });

  it("fills in what a post leaves out", () => {
    const bare = toAmblePost({ id: 1, username: "a", text: "t", unix_timestamp: 1 } as Post);
    expect([bare.likes, bare.liked_by_me, bare.content_warning, bare.ai_label, bare.community_note]).toEqual([0, false, null, null, null]);
  });
});
