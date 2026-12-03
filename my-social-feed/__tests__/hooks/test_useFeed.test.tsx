/** useFeed: only the HTTP client is replaced; the hook, state and paging are real. */
import { act, renderHook, waitFor } from "@testing-library/react";
import api from "@/lib/api";
import { useFeed, FEED_ENDPOINTS, type FeedTab } from "@/hooks/useFeed";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn() } }));
const get = api.get as jest.Mock;

const post = (id: number) => ({ id, text: `post ${id}`, username: "u", likes: 0, reposts: 0, shares: 0, saves: 0, laughs: 0, unix_timestamp: 0 });
const page = (ids: number[], hasMore: boolean) => ({ data: { posts: ids.map(post), has_more: hasMore } });

beforeEach(() => {
  get.mockReset();
  localStorage.clear();
});

describe("useFeed", () => {
  it("loads the first page of the tab's feed", async () => {
    get.mockResolvedValueOnce(page([1, 2], true));
    const { result } = renderHook(() => useFeed("algo", 2));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(get).toHaveBeenCalledWith(FEED_ENDPOINTS.algo, { params: { offset: 0, limit: 2 } });
    expect(result.current.posts.map((p) => p.id)).toEqual([1, 2]);
    expect(result.current.hasMore).toBe(true);
  });

  it("appends the next page from where the last one ended", async () => {
    get.mockResolvedValueOnce(page([1, 2], true)).mockResolvedValueOnce(page([3], false));
    const { result } = renderHook(() => useFeed("algo", 2));
    await waitFor(() => expect(result.current.posts).toHaveLength(2));
    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.posts).toHaveLength(3));
    expect(get).toHaveBeenLastCalledWith(FEED_ENDPOINTS.algo, { params: { offset: 2, limit: 2 } });
    expect(result.current.hasMore).toBe(false);
  });

  it("starts over on the other tab's feed", async () => {
    get.mockResolvedValueOnce(page([1], false)).mockResolvedValueOnce(page([9], false));
    const { result, rerender } = renderHook(({ tab }: { tab: FeedTab }) => useFeed(tab, 5), { initialProps: { tab: "algo" as FeedTab } });
    await waitFor(() => expect(result.current.posts.map((p) => p.id)).toEqual([1]));
    rerender({ tab: "following" });
    await waitFor(() => expect(result.current.posts.map((p) => p.id)).toEqual([9]));
    expect(get).toHaveBeenLastCalledWith(FEED_ENDPOINTS.following, { params: { offset: 0, limit: 5 } });
  });

  it("drops a page that arrives after the reader changed tabs", async () => {
    let finishAlgo: (v: unknown) => void = () => undefined;
    get.mockReturnValueOnce(new Promise((resolve) => { finishAlgo = resolve; })).mockResolvedValueOnce(page([9], false));
    const { result, rerender } = renderHook(({ tab }: { tab: FeedTab }) => useFeed(tab, 5), { initialProps: { tab: "algo" as FeedTab } });
    rerender({ tab: "following" });
    await waitFor(() => expect(result.current.posts.map((p) => p.id)).toEqual([9]));
    await act(async () => finishAlgo(page([1], false)));
    expect(result.current.posts.map((p) => p.id)).toEqual([9]);
  });

  it("says when the feed couldn't load", async () => {
    jest.spyOn(console, "error").mockImplementation(() => undefined);
    get.mockRejectedValueOnce(new Error("offline"));
    const { result } = renderHook(() => useFeed("algo", 5));
    await waitFor(() => expect(result.current.error).toMatch(/Couldn't load posts/));
    expect(result.current.loading).toBe(false);
  });

  it("lets a mode update its posts in place", async () => {
    get.mockResolvedValueOnce(page([1, 2], false));
    const { result } = renderHook(() => useFeed("algo", 5));
    await waitFor(() => expect(result.current.posts).toHaveLength(2));
    act(() => result.current.setPosts((prev) => prev.filter((p) => p.id !== 1)));
    expect(result.current.posts.map((p) => p.id)).toEqual([2]);
  });
});
