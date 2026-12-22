import { act, renderHook } from "@testing-library/react";
import api from "@/lib/api";
import { useBubblesData } from "@/app/bubbles/useBubblesData";
import type { TopicDef } from "@/app/bubbles/types";
import type { Post } from "@/types/post";

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn() },
}));

const mockedApi = api as jest.Mocked<typeof api>;

const topic = {
  label: "Books",
  isFeed: false,
} as TopicDef;

function post(overrides: Partial<Post> = {}): Post {
  return {
    id: 1,
    username: "BookWorm",
    text: "My Favourite Book",
    unix_timestamp: 1700000000,
    likes: 0,
    reposts: 0,
    shares: 0,
    saves: 0,
    laughs: 0,
    ...overrides,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
});

describe("Bubbles brief text", () => {
  it("hands the drawing code a lower-case prefix and the original warning", async () => {
    mockedApi.get.mockResolvedValue({
      data: {
        posts: [post({
          content_warning: "TV SPOILERS",
          image_url: "https://img.test/Hidden.jpg",
          text: "Hidden Words",
        })],
      },
    });

    const { result } = renderHook(() => useBubblesData(null));

    await act(async () => {
      await result.current.fetchTopicPosts(topic, 0);
    });

    expect(result.current.posts).toHaveLength(1);
    expect(result.current.posts[0].text).toBe("content warning: TV SPOILERS");
    expect(result.current.posts[0].username).toBe("BookWorm");
    expect(result.current.posts[0].image_url).toBeNull();
    expect(result.current.posts[0].image_urls).toEqual([]);
  });

  it("preserves AI and author case on warned and open posts", async () => {
    mockedApi.get.mockResolvedValue({
      data: {
        posts: [
          post({ ai_label: "author", content_warning: "Big Spiders" }),
          post({ id: 2, ai_label: "moderator" }),
          post({ id: 3 }),
        ],
      },
    });

    const { result } = renderHook(() => useBubblesData(null));

    await act(async () => {
      await result.current.fetchTopicPosts(topic, 0);
    });

    expect(result.current.posts.map((item) => item.text)).toEqual([
      "[AI-generated] content warning: Big Spiders",
      "[AI-generated] My Favourite Book",
      "My Favourite Book",
    ]);
  });
});
