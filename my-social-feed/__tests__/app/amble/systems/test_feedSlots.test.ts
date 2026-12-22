/** @jest-environment jsdom */

import api from "@/lib/api";
import {
  _resetReaderFeedForTests,
  readerFeed,
  slotsNeeded,
  toAmblePost,
} from "@/app/amble/systems/feedSlots";
import { API_TIMEOUT_MS } from "@/app/amble/data/constants";
import type { Post } from "@/types/post";

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn() },
}));

const mockedApi = api as jest.Mocked<typeof api>;

const row: Post = {
  id: 1,
  username: "ada",
  text: "Hello",
  unix_timestamp: 1_700_000_000,
  likes: 0,
  reposts: 0,
  saves: 0,
  shares: 0,
  laughs: 0,
  liked_by_me: false,
  reposted_by_me: false,
  saved_by_me: false,
};

beforeEach(() => {
  mockedApi.get.mockReset();
  _resetReaderFeedForTests();
  localStorage.clear();
  localStorage.setItem("token", "reader");
});

afterEach(() => {
  _resetReaderFeedForTests();
  localStorage.clear();
});

describe("readerFeed", () => {
  it("reads the top of the reader's feed once per visit", async () => {
    mockedApi.get.mockResolvedValue({ data: { posts: [row] } });

    expect(await readerFeed(8)).toEqual([row]);
    expect(await readerFeed(8)).toEqual([row]);

    expect(mockedApi.get).toHaveBeenCalledTimes(1);

    expect(mockedApi.get).toHaveBeenCalledWith("/posts/algo", {
      params: { offset: 0, limit: 8 },
      timeout: API_TIMEOUT_MS,
      seenAccount: "reader",
    });
  });

  it("tries again after a failed read", async () => {
    mockedApi.get.mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValue({ data: { posts: [] } });

    await expect(readerFeed(8)).rejects.toThrow("offline");

    expect(await readerFeed(8)).toEqual([]);
    expect(mockedApi.get).toHaveBeenCalledTimes(2);
  });

  it("rejects malformed feed posts and does not cache the failure", async () => {
    mockedApi.get.mockResolvedValueOnce({ data: { posts: [{ id: 1 }] } })
      .mockResolvedValueOnce({ data: { posts: [row] } });

    await expect(readerFeed(8)).rejects.toThrow("Invalid reader feed post.");

    expect(await readerFeed(8)).toEqual([row]);
    expect(mockedApi.get).toHaveBeenCalledTimes(2);
  });

  it("does not reuse another account's snapshot", async () => {
    const other = { ...row, id: 2, text: "Other reader's post" };

    mockedApi.get.mockResolvedValueOnce({ data: { posts: [row] } })
      .mockResolvedValueOnce({ data: { posts: [other] } });

    expect(await readerFeed(8)).toEqual([row]);

    localStorage.setItem("token", "other-reader");

    expect(await readerFeed(8)).toEqual([other]);

    expect(mockedApi.get).toHaveBeenCalledTimes(2);
    expect(mockedApi.get).toHaveBeenLastCalledWith("/posts/algo", {
      params: { offset: 0, limit: 8 },
      timeout: API_TIMEOUT_MS,
      seenAccount: "other-reader",
    });
  });

  it("rejects an in-flight response after the account changes", async () => {
    mockedApi.get.mockResolvedValueOnce({ data: { posts: [row] } });

    const pending = readerFeed(8);
    localStorage.setItem("token", "other-reader");

    await expect(pending).rejects.toThrow("The signed-in reader changed.");
  });

  it("rejects in-flight responses after a visit ends", async () => {
    mockedApi.get.mockResolvedValueOnce({ data: { posts: [row] } });

    const pending = readerFeed(8);
    _resetReaderFeedForTests();

    await expect(pending).rejects.toThrow("This Amble visit has ended.");
  });

  it("rejects signed-out reads without contacting the feed", async () => {
    localStorage.removeItem("token");

    await expect(readerFeed(8)).rejects.toThrow("Sign in to read your feed.");

    expect(mockedApi.get).not.toHaveBeenCalled();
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
    const post = {
      id: 3,
      username: "ada",
      text: "hi",
      unix_timestamp: 5,
      likes: 2,
      reposts: 1,
      saves: 0,
      liked_by_me: true,
      content_warning: "spiders",
      ai_label: "author",
      community_note: { id: 1, text: "n", source_url: null },
    } as Post;

    expect(toAmblePost(post)).toEqual({
      id: 3,
      author: "ada",
      text: "hi",
      unix_timestamp: 5,
      likes: 2,
      reposts: 1,
      saves: 0,
      liked_by_me: true,
      reposted_by_me: false,
      content_warning: "spiders",
      ai_label: "author",
      community_note: { id: 1, text: "n", source_url: null },
    });
  });

  it("fills in what a post leaves out", () => {
    const bare = toAmblePost({
      id: 1,
      username: "a",
      text: "t",
      unix_timestamp: 1,
    } as Post);

    expect([
      bare.likes,
      bare.liked_by_me,
      bare.content_warning,
      bare.ai_label,
      bare.community_note,
    ]).toEqual([0, false, null, null, null]);
  });
});
