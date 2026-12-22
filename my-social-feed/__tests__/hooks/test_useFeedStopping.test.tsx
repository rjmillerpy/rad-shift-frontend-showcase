import { act, renderHook, waitFor } from "@testing-library/react";
import api from "@/lib/api";
import { useFeed, type FeedTab } from "@/hooks/useFeed";
import { useReadingSettings } from "@/hooks/useReadingSettings";

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn() },
}));

jest.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ token: null }),
}));

jest.mock("@/hooks/useReadingSettings", () => ({
  useReadingSettings: jest.fn(),
}));

const get = api.get as jest.Mock;
const settings = useReadingSettings as jest.Mock;

function page(start: number, count: number, hasMore = true) {
  return {
    data: {
      posts: Array.from({ length: count }, (_, index) => ({
        id: start + index,
        text: `post ${start + index}`,
        username: "reader",
        likes: 0,
        reposts: 0,
        shares: 0,
        saves: 0,
        laughs: 0,
        unix_timestamp: 0,
      })),
      has_more: hasMore,
    },
  };
}

beforeEach(() => {
  get.mockReset();

  settings.mockReturnValue({
    stopAfter: 20,
    readingView: false,
    loaded: true,
  });
});

describe("useFeed stopping points", () => {
  it("buffers posts beyond a 15-post set", async () => {
    settings.mockReturnValue({ stopAfter: 15 });
    get.mockResolvedValueOnce(page(1, 20));

    const { result } = renderHook(() => useFeed("algo", 20));

    await waitFor(() => expect(result.current.posts).toHaveLength(15));

    expect(result.current.atStoppingPoint).toBe(true);
    expect(result.current.posts[14]?.id).toBe(15);
    expect(get).toHaveBeenCalledTimes(1);

    act(() => result.current.showFiveMore?.());

    await waitFor(() => expect(result.current.posts).toHaveLength(20));

    expect(result.current.atStoppingPoint).toBe(true);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it("fetches a whole page to reveal five more posts", async () => {
    get
      .mockResolvedValueOnce(page(1, 20))
      .mockResolvedValueOnce(page(21, 20));

    const { result } = renderHook(() => useFeed("algo", 20));

    await waitFor(() => expect(result.current.atStoppingPoint).toBe(true));

    act(() => result.current.showFiveMore?.());

    await waitFor(() => expect(result.current.posts).toHaveLength(25));

    expect(result.current.posts[24]?.id).toBe(25);
    expect(result.current.atStoppingPoint).toBe(true);

    expect(get).toHaveBeenLastCalledWith("/posts/algo", {
      params: { offset: 20, limit: 20 },
    });

    act(() => result.current.showFiveMore?.());

    await waitFor(() => expect(result.current.posts).toHaveLength(30));

    expect(get).toHaveBeenCalledTimes(2);
    expect(result.current.atStoppingPoint).toBe(true);
  });

  it("supports server pages smaller than a set", async () => {
    get
      .mockResolvedValueOnce(page(1, 10))
      .mockResolvedValueOnce(page(11, 10))
      .mockResolvedValueOnce(page(21, 10));

    const { result } = renderHook(() => useFeed("algo", 10));

    await waitFor(() => expect(result.current.posts).toHaveLength(10));

    expect(result.current.atStoppingPoint).toBe(false);

    act(() => result.current.loadMore());

    await waitFor(() => expect(result.current.posts).toHaveLength(20));

    expect(result.current.atStoppingPoint).toBe(true);

    act(() => result.current.showFiveMore?.());

    await waitFor(() => expect(result.current.posts).toHaveLength(25));

    expect(get).toHaveBeenLastCalledWith("/posts/algo", {
      params: { offset: 20, limit: 10 },
    });
  });

  it("never stops when no limit is selected", async () => {
    settings.mockReturnValue({ stopAfter: 0 });

    get
      .mockResolvedValueOnce(page(1, 40))
      .mockResolvedValueOnce(page(41, 40, false));

    const { result } = renderHook(() => useFeed("algo", 40));

    await waitFor(() => expect(result.current.posts).toHaveLength(40));

    expect(result.current.atStoppingPoint).toBe(false);

    act(() => result.current.loadMore());

    await waitFor(() => expect(result.current.posts).toHaveLength(80));

    expect(result.current.atStoppingPoint).toBe(false);
  });

  it("leaves self-managed feeds uncapped", async () => {
    get.mockResolvedValueOnce(page(1, 40));

    const { result } = renderHook(() => useFeed("algo", 40));

    act(() => result.current.setSelfManaged?.(true));

    await waitFor(() => expect(result.current.posts).toHaveLength(40));

    expect(result.current.atStoppingPoint).toBe(false);
  });

  it("does not offer more posts when the server is exhausted", async () => {
    get.mockResolvedValueOnce(page(1, 20, false));

    const { result } = renderHook(() => useFeed("algo", 20));

    await waitFor(() => expect(result.current.posts).toHaveLength(20));

    expect(result.current.hasMore).toBe(false);
    expect(result.current.atStoppingPoint).toBe(false);
  });

  it("uses the fetched offset after an edit to visible posts", async () => {
    get
      .mockResolvedValueOnce(page(1, 20))
      .mockResolvedValueOnce(page(21, 20));

    const { result } = renderHook(() => useFeed("algo", 20));

    await waitFor(() => expect(result.current.posts).toHaveLength(20));

    act(() => {
      result.current.setPosts((posts) =>
        posts.filter((post) => post.id !== 1),
      );
    });

    act(() => result.current.loadMore());

    await waitFor(() => expect(get).toHaveBeenCalledTimes(2));

    expect(get).toHaveBeenLastCalledWith("/posts/algo", {
      params: { offset: 20, limit: 20 },
    });
  });

  it("starts a fresh set after switching tabs", async () => {
    get
      .mockResolvedValueOnce(page(1, 40))
      .mockResolvedValueOnce(page(101, 40));

    const { result, rerender } = renderHook(
      ({ tab }: { tab: FeedTab }) => useFeed(tab, 40),
      { initialProps: { tab: "algo" as FeedTab } },
    );

    await waitFor(() => expect(result.current.posts).toHaveLength(20));

    act(() => result.current.showFiveMore?.());

    await waitFor(() => expect(result.current.posts).toHaveLength(25));

    rerender({ tab: "following" });

    await waitFor(() => expect(result.current.posts[0]?.id).toBe(101));

    expect(result.current.posts).toHaveLength(20);
    expect(result.current.atStoppingPoint).toBe(true);
  });
});
