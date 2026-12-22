/** @jest-environment jsdom */

import api from "@/lib/api";
import { API_URL } from "@/lib/config";
import { markSeen, resetSeenPostsForTests } from "@/lib/seenPosts";

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { post: jest.fn() },
}));

const post = jest.mocked(api.post);
const originalFetch = globalThis.fetch;
const send = jest.fn();

beforeEach(() => {
  jest.useFakeTimers();
  localStorage.setItem("token", "reader");
  globalThis.fetch = send;
});

afterEach(() => {
  resetSeenPostsForTests();
  localStorage.clear();
  globalThis.fetch = originalFetch;
  jest.clearAllMocks();
  jest.useRealTimers();
});

it("flushes each 50 distinct IDs and skips previously reported IDs", () => {
  const ids = Array.from({ length: 101 }, (_, i) => i + 1);
  markSeen(1);
  for (const id of ids.slice(0, 49)) markSeen(id);
  expect(post).not.toHaveBeenCalled();

  for (const id of ids.slice(49)) markSeen(id);
  markSeen(1);
  expect(post).toHaveBeenCalledTimes(2);
  expect(post).toHaveBeenNthCalledWith(
    1, "/posts/seen", { post_ids: ids.slice(0, 50) }, expect.anything(),
  );
  expect(post).toHaveBeenNthCalledWith(
    2, "/posts/seen", { post_ids: ids.slice(50, 100) }, expect.anything(),
  );
  jest.advanceTimersByTime(10_000);
  expect(post).toHaveBeenLastCalledWith("/posts/seen", { post_ids: [101] }, expect.anything());
});

it("flushes ten seconds after the first pending ID and stops when empty", () => {
  markSeen(7);
  jest.advanceTimersByTime(9999);
  markSeen(8);
  expect(post).not.toHaveBeenCalled();
  jest.advanceTimersByTime(1);
  expect(post).toHaveBeenCalledWith("/posts/seen", { post_ids: [7, 8] }, expect.anything());
  jest.advanceTimersByTime(30_000);
  expect(post).toHaveBeenCalledTimes(1);
  expect(jest.getTimerCount()).toBe(0);
});

it("sends the pending batch once with keepalive on pagehide", () => {
  markSeen(42);
  window.dispatchEvent(new Event("pagehide"));
  window.dispatchEvent(new Event("pagehide"));
  jest.advanceTimersByTime(10_000);
  expect(post).not.toHaveBeenCalled();
  expect(send).toHaveBeenCalledTimes(1);
  expect(send).toHaveBeenCalledWith(`${API_URL}/posts/seen`, {
    method: "POST",
    keepalive: true,
    headers: { Authorization: "Bearer reader", "Content-Type": "application/json" },
    body: JSON.stringify({ post_ids: [42] }),
  });
});

it("also flushes when the document becomes hidden", () => {
  const visibility = jest.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
  try {
    markSeen(9);
    document.dispatchEvent(new Event("visibilitychange"));
    expect(send).toHaveBeenCalledTimes(1);
  } finally {
    visibility.mockRestore();
  }
});

it("discards pending IDs on sign-out and ignores signed-out impressions", () => {
  markSeen(1);
  localStorage.removeItem("token");
  window.dispatchEvent(new Event("pagehide"));
  for (let id = 1; id <= 50; id++) markSeen(id);
  jest.advanceTimersByTime(10_000);
  expect(post).not.toHaveBeenCalled();
  expect(send).not.toHaveBeenCalled();
});

it("never sends one reader's batch under another reader's token", () => {
  markSeen(1);
  localStorage.setItem("token", "another-reader");
  jest.advanceTimersByTime(10_000);
  expect(post).not.toHaveBeenCalled();
});
