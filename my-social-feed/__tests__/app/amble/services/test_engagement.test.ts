/** @jest-environment jsdom */

import {
  reportPost,
  toggleLike,
  toggleRepost,
  toggleSave,
} from "@/app/amble/services/engagement";
import api from "@/lib/api";
import {
  AMBLE_ENGAGEMENT_EVENT,
  API_TIMEOUT_MS,
} from "@/app/amble/data/constants";

jest.mock("@/lib/api");

const mockedPost = api.post as jest.MockedFunction<typeof api.post>;
const config = { timeout: API_TIMEOUT_MS, seenAccount: "reader" };

describe("engagement client", () => {
  beforeEach(() => {
    mockedPost.mockReset();
    localStorage.clear();
    localStorage.setItem("token", "reader");
  });

  afterEach(() => {
    localStorage.clear();
  });

  it("toggleLike maps { likes, action: 'liked' } to { likes, liked_by_me: true }", async () => {
    mockedPost.mockResolvedValueOnce({ data: { likes: 4, action: "liked" } });

    const result = await toggleLike(42);

    expect(result).toEqual({ likes: 4, liked_by_me: true });
    expect(mockedPost).toHaveBeenCalledWith("/posts/like/42", undefined, config);
  });

  it("toggleLike maps 'unliked' back to liked_by_me: false", async () => {
    mockedPost.mockResolvedValueOnce({ data: { likes: 3, action: "unliked" } });

    const result = await toggleLike(7);

    expect(result.liked_by_me).toBe(false);
    expect(result.likes).toBe(3);
  });

  it("toggleRepost recognises 're-posted' as the truthy action string", async () => {
    mockedPost.mockResolvedValueOnce({
      data: { reposts: 1, action: "re-posted" },
    });

    const result = await toggleRepost(9);

    expect(result).toEqual({ reposts: 1, reposted_by_me: true });
    expect(mockedPost).toHaveBeenCalledWith("/posts/repost/9", undefined, config);
  });

  it("toggleSave maps 'saved' to saved_by_me: true", async () => {
    mockedPost.mockResolvedValueOnce({ data: { saves: 2, action: "saved" } });

    const result = await toggleSave(11);

    expect(result).toEqual({ saves: 2, saved_by_me: true });
    expect(mockedPost).toHaveBeenCalledWith("/posts/save/11", undefined, config);
  });

  it("dispatches AMBLE_ENGAGEMENT_EVENT on success so the HUD counter fires", async () => {
    mockedPost.mockResolvedValueOnce({ data: { likes: 1, action: "liked" } });

    const listener = jest.fn();
    window.addEventListener(AMBLE_ENGAGEMENT_EVENT, listener);

    try {
      await toggleLike(100);

      expect(listener).toHaveBeenCalledTimes(1);

      const event = listener.mock.calls[0][0] as CustomEvent;
      expect(event.detail).toEqual({ kind: "like", postId: 100 });
    } finally {
      window.removeEventListener(AMBLE_ENGAGEMENT_EVENT, listener);
    }
  });

  it("propagates errors from the underlying api.post", async () => {
    mockedPost.mockRejectedValueOnce(new Error("network"));

    await expect(toggleLike(1)).rejects.toThrow("network");
    expect(mockedPost).toHaveBeenCalledTimes(1);
  });

  it("sends reports to the moderation endpoint with the reader account", async () => {
    mockedPost.mockResolvedValueOnce({ data: {} });

    await reportPost(42, "Harassment");

    expect(mockedPost).toHaveBeenCalledTimes(1);
    expect(mockedPost).toHaveBeenCalledWith(
      "/posts/report/42",
      { reason: "Harassment" },
      config,
    );
  });

  it("does not retry a failed report", async () => {
    mockedPost.mockRejectedValueOnce(new Error("offline"));

    await expect(reportPost(42, "Harassment")).rejects.toThrow("offline");

    expect(mockedPost).toHaveBeenCalledTimes(1);
  });

  it("refuses engagement and reporting without a reader", async () => {
    localStorage.removeItem("token");

    await expect(toggleLike(42)).rejects.toThrow("The signed-in reader changed.");
    await expect(toggleRepost(42)).rejects.toThrow("The signed-in reader changed.");
    await expect(toggleSave(42)).rejects.toThrow("The signed-in reader changed.");
    await expect(reportPost(42, "Spam")).rejects.toThrow("The signed-in reader changed.");

    expect(mockedPost).not.toHaveBeenCalled();
  });

  it("discards a previous account's success without announcing engagement", async () => {
    mockedPost.mockResolvedValueOnce({ data: { likes: 1, action: "liked" } });

    const listener = jest.fn();
    window.addEventListener(AMBLE_ENGAGEMENT_EVENT, listener);

    try {
      const pending = toggleLike(42);
      localStorage.setItem("token", "other-reader");

      await expect(pending).rejects.toThrow("The signed-in reader changed.");

      expect(listener).not.toHaveBeenCalled();
      expect(mockedPost).toHaveBeenCalledTimes(1);
    } finally {
      window.removeEventListener(AMBLE_ENGAGEMENT_EVENT, listener);
    }
  });

  it("rejects a report response belonging to the previous account", async () => {
    mockedPost.mockResolvedValueOnce({ data: {} });

    const pending = reportPost(42, "Spam");
    localStorage.setItem("token", "other-reader");

    await expect(pending).rejects.toThrow("The signed-in reader changed.");

    expect(mockedPost).toHaveBeenCalledTimes(1);
  });
});
