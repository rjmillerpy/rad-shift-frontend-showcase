/**
 * Tests for the Bubbles overview and constellation.
 */
import React from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen, fireEvent, waitFor, act, within } from "@testing-library/react";
import api from "@/lib/api";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn(), patch: jest.fn(), interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } }, defaults: { baseURL: "", headers: { common: {} } } } }));
const mockedApi = api as jest.Mocked<typeof api>;

const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));
jest.mock("next/link", () => {
  return ({ children, href, ...props }: any) =>
    React.createElement("a", { href, ...props }, children);
});

let rafCallbacks: FrameRequestCallback[] = [];
const originalRAF = global.requestAnimationFrame;
const originalCAF = global.cancelAnimationFrame;
const originalWidth = window.innerWidth;
const originalHeight = window.innerHeight;

beforeAll(() => {
  global.requestAnimationFrame = (cb: FrameRequestCallback) => {
    rafCallbacks.push(cb);
    return rafCallbacks.length;
  };
  global.cancelAnimationFrame = () => {};
});

afterAll(() => {
  global.requestAnimationFrame = originalRAF;
  global.cancelAnimationFrame = originalCAF;
});

import BubblesFeedPage from "@/app/bubbles/page";

const css = readFileSync(
  join(__dirname, "../../../src/app/bubbles/bubbles.css"),
  "utf8",
);

function setViewport(width: number, height: number) {
  Object.defineProperty(window, "innerWidth", {
    writable: true, configurable: true, value: width,
  });
  Object.defineProperty(window, "innerHeight", {
    writable: true, configurable: true, value: height,
  });
}

function advance(ms: number) {
  act(() => jest.advanceTimersByTime(ms));
}

function openTopic(name = "Technology") {
  fireEvent.click(screen.getByRole("button", { name }));
  advance(400);
}

function openGoalPrompt() {
  fireEvent.click(screen.getByRole("button", { name: "Set an intention" }));
  return screen.getByTestId("goal-input") as HTMLInputElement;
}

function constellation() {
  const field = document.querySelector<HTMLElement>(".bubble-constellation");
  if (!field) throw new Error("Expected an active constellation");
  return within(field);
}

function center() {
  const art = document.querySelector<HTMLElement>(".bubble-center-art");
  if (!art) throw new Error("Expected a constellation centre");
  return within(art);
}

function setSearchPosts(posts: unknown[], hasMore = false) {
  mockedApi.get.mockImplementation((url: string) => {
    if (url.includes("/search/posts")) {
      return Promise.resolve({ data: { posts, has_more: hasMore } });
    }
    return Promise.resolve({ data: { profile_picture_url: null, tags: [] } });
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  localStorage.clear();
  rafCallbacks = [];
  jest.spyOn(console, "error").mockImplementation(() => {});
  mockedApi.get.mockResolvedValue({ data: { profile_picture_url: null } });
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  setViewport(originalWidth, originalHeight);
});

describe("BubblesFeedPage — Overview", () => {
  it("renders all topic bubbles", () => {
    render(<BubblesFeedPage />);
    expect(screen.getByTitle("my algo")).toBeInTheDocument();
    expect(screen.getByTitle("Following")).toBeInTheDocument();
    expect(screen.getByTitle("Technology")).toBeInTheDocument();
    expect(screen.getByTitle("Music")).toBeInTheDocument();
    expect(screen.getByTitle("Gaming")).toBeInTheDocument();
  });

  it("renders 20 default topic bubbles", () => {
    render(<BubblesFeedPage />);
    const topics = screen.getByRole("group", { name: "Topics" });
    const buttons = within(topics).getAllByRole("button");

    expect(buttons).toHaveLength(20);
    expect(buttons.filter((button) => button.dataset.feed === "true")).toHaveLength(2);
    expect(buttons.filter((button) => button.dataset.feed === "false")).toHaveLength(18);
  });

  it("feed bubbles have a distinct border and full cell size", () => {
    render(<BubblesFeedPage />);
    const algo = screen.getByTitle("my algo");
    expect(algo).toHaveClass("bubble-topic");
    expect(algo).toHaveAttribute("data-feed", "true");
    expect(algo.parentElement!.style.getPropertyValue("--topic-size")).toBe("100%");
    expect(css).toMatch(
      /\.bubble-topic\[data-feed="true"\]\s*\{[^}]*border-width:\s*2px[^}]*border-color:\s*#c8f8ed/,
    );
  });

  it("clicking a topic transitions to zoomed view", async () => {
    setSearchPosts([]);
    render(<BubblesFeedPage />);
    openTopic();

    await waitFor(() => {
      expect(center().getByText("Technology")).toBeVisible();
      expect(screen.getByText("🎈")).toBeInTheDocument();
      expect(screen.getByText("←")).toBeInTheDocument();
    });
  });

  it("pops Music from its focused action and restores it from the overview", () => {
    render(<BubblesFeedPage />);

    const restoreName = "bring back popped topics";
    const music = screen.getByRole("button", { name: "Music" });
    const survivor = screen.getByRole("button", { name: "Science" });

    expect(screen.queryByRole("button", { name: restoreName }))
      .not.toBeInTheDocument();

    act(() => music.focus());

    const pop = screen.getByRole("button", { name: /^pop topic music$/i });
    act(() => pop.focus());
    fireEvent.click(pop);

    expect(music.closest(".floating-topic"))
      .toHaveAttribute("data-popping", "true");
    expect(music).toBeDisabled();

    expect(screen.getByRole("button", { name: restoreName }))
      .toBeVisible();

    advance(219);
    expect(music).toBeInTheDocument();

    advance(1);
    expect(screen.queryByRole("button", { name: "Music" }))
      .not.toBeInTheDocument();

    advance(680);

    const restore = screen.getByRole("button", { name: restoreName });
    expect(restore).toBeVisible();
    expect(restore).toBeEnabled();
    expect(screen.getByRole("button", { name: "Science" })).toBe(survivor);
    expect(screen.queryByTestId("context-bar")).not.toBeInTheDocument();

    fireEvent.click(restore);

    const restored = screen.getByRole("button", { name: "Music" });
    expect(restored).toBeVisible();
    expect(restored).toBeEnabled();
    expect(restored.closest(".floating-topic"))
      .toHaveAttribute("data-popping", "false");

    expect(screen.queryByRole("button", { name: restoreName }))
      .not.toBeInTheDocument();

    expect(screen.getByRole("button", { name: "Science" })).toBe(survivor);
    expect(screen.getByText("Popped topics restored")).toBeInTheDocument();
  });

  it("restores multiple popped topics including keyboard dismissals", () => {
    render(<BubblesFeedPage />);

    const music = screen.getByRole("button", { name: "Music" });
    const gaming = screen.getByRole("button", { name: "Gaming" });

    act(() => music.focus());
    fireEvent.keyDown(music, { key: "Delete" });
    fireEvent.keyDown(music, { key: "Delete", repeat: true });

    act(() => gaming.focus());
    fireEvent.keyDown(gaming, { key: "Delete" });

    advance(220);

    expect(screen.queryByTitle("Music")).not.toBeInTheDocument();
    expect(screen.queryByTitle("Gaming")).not.toBeInTheDocument();

    const restore = screen.getByRole("button", {
      name: "bring back popped topics",
    });

    fireEvent.click(restore);

    expect(screen.getByRole("button", { name: "Music" })).toBeEnabled();
    expect(screen.getByRole("button", { name: "Gaming" })).toBeEnabled();

    expect(screen.queryByRole("button", {
      name: "bring back popped topics",
    })).not.toBeInTheDocument();
  });

  it("cancels unfinished topic exits when restore is clicked immediately", () => {
    render(<BubblesFeedPage />);

    const music = screen.getByRole("button", { name: "Music" });
    act(() => music.focus());

    fireEvent.click(screen.getByRole("button", {
      name: /^pop topic music$/i,
    }));

    advance(100);

    fireEvent.click(screen.getByRole("button", {
      name: "bring back popped topics",
    }));

    advance(1000);

    expect(screen.getByRole("button", { name: "Music" })).toBeEnabled();

    expect(screen.getByTitle("Music").closest(".floating-topic"))
      .toHaveAttribute("data-popping", "false");

    expect(screen.queryByRole("button", {
      name: "bring back popped topics",
    })).not.toBeInTheDocument();
  });

  it("keeps popped topics dismissed across a visit to another topic", async () => {
    setSearchPosts([]);
    render(<BubblesFeedPage />);

    const music = screen.getByRole("button", { name: "Music" });
    act(() => music.focus());
    fireEvent.keyDown(music, { key: "Delete" });
    advance(220);

    openTopic("Technology");

    fireEvent.click(await screen.findByText("🎈"));
    advance(400);

    expect(screen.queryByTitle("Music")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", {
      name: "bring back popped topics",
    }));

    expect(screen.getByRole("button", { name: "Music" })).toBeVisible();
  });
});

describe("BubblesFeedPage — Zoomed View", () => {
  const mockPosts = [
    { id: 1, text: "Tech post about AI", username: "tech_bot", likes: 5, reposts: 2, shares: 1, saves: 0, unix_timestamp: 1700000000, post_metadata: {}, replies_count: 0, quotes_count: 0, slop_count: 0 },
    { id: 2, text: "Quantum computing breakthrough", username: "tech_bot", likes: 3, reposts: 1, shares: 0, saves: 0, unix_timestamp: 1700000060, post_metadata: {}, replies_count: 0, quotes_count: 0, slop_count: 0 },
    { id: 3, text: "Rust framework compiles fast", username: "tech_bot", likes: 8, reposts: 4, shares: 2, saves: 1, unix_timestamp: 1700000120, post_metadata: {}, replies_count: 0, quotes_count: 0, slop_count: 0 },
  ];

  beforeEach(() => {
    mockedApi.get.mockImplementation((url: string) => {
      if (url.includes("/search/posts")) return Promise.resolve({ data: { posts: mockPosts, has_more: true } });
      if (url.includes("/posts/algo")) return Promise.resolve({ data: { posts: mockPosts, has_more: false } });
      if (url.includes("/posts/following")) return Promise.resolve({ data: { posts: [], has_more: false } });
      if (url.includes("/posts")) return Promise.resolve({ data: { posts: mockPosts, has_more: false } });
      return Promise.resolve({ data: { profile_picture_url: null } });
    });
  });

  async function renderTechnology() {
    render(<BubblesFeedPage />);
    openTopic();
    return screen.findByText(/Tech post about AI/);
  }

  async function drillIntoPost() {
    const post = await renderTechnology();
    advance(2100);
    fireEvent.click(post);
    advance(400);
    return center().getByTitle("Tech post about AI");
  }

  async function openQuickMenu() {
    const post = await renderTechnology();
    fireEvent.contextMenu(post, { clientX: 400, clientY: 300 });
    return screen.getByTestId("quick-action-menu");
  }

  it("shows post content in orbit bubbles", async () => {
    await renderTechnology();
    expect(screen.getByText(/Tech post about AI/)).toBeInTheDocument();
    expect(screen.getByText(/Quantum computing/)).toBeInTheDocument();
  });

  it("shows connection lines (SVG)", async () => {
    const { container } = render(<BubblesFeedPage />);
    openTopic();

    await waitFor(() => {
      const lines = container.querySelectorAll("svg.bubble-connections line");
      expect(lines.length).toBeGreaterThan(0);
    });
  });

  it("clicking balloon returns to overview", async () => {
    render(<BubblesFeedPage />);
    openTopic();

    fireEvent.click(await screen.findByText("🎈"));
    advance(400);

    await waitFor(() => {
      expect(screen.getByTitle("Technology")).toBeVisible();
      expect(screen.getByTitle("Science")).toBeVisible();
      expect(screen.queryByTestId("context-bar")).not.toBeInTheDocument();
    });
  });

  it("clicking paginate button loads more posts", async () => {
    await renderTechnology();
    fireEvent.click(screen.getByAltText("Load more"));

    await waitFor(() => {
      expect(mockedApi.get).toHaveBeenCalledWith(
        expect.stringContaining("/search/posts"),
        expect.objectContaining({
          params: expect.objectContaining({ q: "Technology", offset: 15 }),
        }),
      );
    });
  });

  it("clicking a post bubble makes it the center", async () => {
    const selected = await drillIntoPost();
    expect(selected).toBeVisible();
    expect(selected).toHaveAccessibleName("Open post");
    expect(screen.getByText("🎈")).toBeInTheDocument();
    expect(screen.getByText("←")).toBeInTheDocument();
  });

  it("back button navigates to previous view", async () => {
    render(<BubblesFeedPage />);
    openTopic();

    fireEvent.click(await screen.findByText("←"));
    advance(400);

    await waitFor(() => {
      expect(screen.getByTitle("Technology")).toBeVisible();
      expect(screen.queryByTestId("context-bar")).not.toBeInTheDocument();
    });
  });

  it("Algo feed bubble fetches from /posts/algo", async () => {
    render(<BubblesFeedPage />);
    openTopic("my algo");

    await waitFor(() => {
      const algoCalls = mockedApi.get.mock.calls.filter(
        (c) => (c[0] as string).includes("/posts/algo"),
      );
      expect(algoCalls.length).toBeGreaterThan(0);
    });
  });

  it("Following feed bubble fetches from /posts/following", async () => {
    localStorage.setItem("token", "test-token");
    render(<BubblesFeedPage />);
    openTopic("Following");

    await waitFor(() => {
      const followCalls = mockedApi.get.mock.calls.filter(
        (c) => (c[0] as string).includes("/posts/following"),
      );
      expect(followCalls.length).toBeGreaterThan(0);
    });
  });

  it("topic search uses search endpoint", async () => {
    render(<BubblesFeedPage />);
    openTopic("Science");

    await waitFor(() => {
      const searchCalls = mockedApi.get.mock.calls.filter(
        (c) => (c[0] as string).includes("/search/posts"),
      );
      expect(searchCalls.length).toBeGreaterThan(0);
      const params = searchCalls[0][1]?.params as { q?: string } | undefined;
      expect(params?.q).toBe("Science");
    });
  });

  it("shows loading indicator when fetching posts", async () => {
    mockedApi.get.mockImplementation((url: string) => {
      if (url.includes("/search/posts")) return new Promise(() => {});
      return Promise.resolve({ data: { profile_picture_url: null } });
    });

    render(<BubblesFeedPage />);
    openTopic();
    expect(screen.getByText("Loading posts...")).toBeInTheDocument();
  });

  it("truncates long post text and shows ellipsis", async () => {
    const longPost = {
      id: 99, text: "A".repeat(200), username: "u", likes: 0, reposts: 0,
      shares: 0, saves: 0, unix_timestamp: 1700000000, post_metadata: {},
      replies_count: 0, quotes_count: 0, slop_count: 0,
    };
    setSearchPosts([longPost]);

    render(<BubblesFeedPage />);
    openTopic();

    await waitFor(() => {
      const truncated = screen.getByText(/A{10,}/);
      expect(truncated.textContent!.length).toBeLessThan(200);
      expect(truncated.textContent!).toContain("…");
    });
  });

  it("short posts get smaller bubbles than long posts", async () => {
    const shortPost = { ...mockPosts[0], id: 70, text: "Hi" };
    const longPost = { ...mockPosts[0], id: 71, text: "B".repeat(150) };
    setSearchPosts([shortPost, longPost]);

    render(<BubblesFeedPage />);
    openTopic();

    await waitFor(() => {
      const shortBtn = screen.getByText("Hi").closest("button")!;
      const longBtn = screen.getByText(/B{10,}/).closest("button")!;
      expect(parseInt(longBtn.style.width)).toBeGreaterThan(parseInt(shortBtn.style.width));
    });
  });

  it("hover on topic bubbles uses motion-aware CSS scaling", () => {
    render(<BubblesFeedPage />);
    const tech = screen.getByTitle("Technology");
    expect(tech).toHaveClass("bubble-topic");
    expect(css).toMatch(
      /@media\s*\(prefers-reduced-motion:\s*no-preference\)[\s\S]*?\.bubble-topic:hover\s*\{[^}]*scale:\s*1\.035/,
    );
    fireEvent.mouseEnter(tech);
    expect(tech.style.transform).toBe("");
    fireEvent.mouseLeave(tech);
    expect(tech.style.transform).toBe("");
  });

  it("hover on orbit bubbles scales up", async () => {
    setSearchPosts([{ ...mockPosts[0], text: "Hover test post" }]);
    render(<BubblesFeedPage />);
    openTopic();

    const postText = await screen.findByText(/Hover test post/);
    const postBtn = postText.closest("button")!;
    const hoverContainer = postBtn.parentElement!;
    fireEvent.mouseEnter(hoverContainer);
    expect(hoverContainer.style.transform).toBe("scale(1.12)");
    fireEvent.mouseLeave(hoverContainer);
    expect(hoverContainer.style.transform).toBe("scale(1)");
  });

  it("center bubble shows selected topic name", async () => {
    setSearchPosts([]);
    render(<BubblesFeedPage />);
    openTopic("Music");

    await waitFor(() => {
      expect(center().getByText("Music")).toBeVisible();
    });
  });

  it("shows subcategory bubbles from tags endpoint for feed tabs", async () => {
    mockedApi.get.mockImplementation((url: string) => {
      if (url.includes("/posts/tags")) return Promise.resolve({ data: { tags: ["technology", "science", "music"] } });
      if (url.includes("/posts/algo")) return Promise.resolve({ data: { posts: mockPosts, has_more: false } });
      return Promise.resolve({ data: { profile_picture_url: null } });
    });

    render(<BubblesFeedPage />);
    openTopic("my algo");

    await waitFor(() => {
      expect(constellation().getByText("technology")).toBeVisible();
      expect(constellation().getByText("science")).toBeVisible();
      expect(constellation().getByText("music")).toBeVisible();
    });
  });

  it("shows subcategory bubbles extracted from search results for general topics", async () => {
    setSearchPosts([
      { ...mockPosts[0], post_metadata: { tags: ["ai", "ml"] } },
    ]);

    render(<BubblesFeedPage />);
    openTopic();

    await waitFor(() => {
      expect(screen.getByText("ai")).toBeInTheDocument();
      expect(screen.getByText("ml")).toBeInTheDocument();
    });
  });

  it("clicking a subcategory bubble drills into that topic", async () => {
    mockedApi.get.mockImplementation((url: string) => {
      if (url.includes("/posts/tags")) return Promise.resolve({ data: { tags: ["science"] } });
      if (url.includes("/posts/algo")) return Promise.resolve({ data: { posts: mockPosts, has_more: false } });
      if (url.includes("/search/posts")) return Promise.resolve({ data: { posts: [], has_more: false } });
      return Promise.resolve({ data: { profile_picture_url: null } });
    });

    render(<BubblesFeedPage />);
    openTopic("my algo");

    const science = await constellation().findByRole("button", { name: "science" });
    advance(2100);
    fireEvent.click(science);
    advance(400);

    await waitFor(() => {
      expect(center().getByText("science")).toBeVisible();
      expect(mockedApi.get).toHaveBeenCalledWith(
        expect.stringContaining("/search/posts"),
        expect.objectContaining({
          params: expect.objectContaining({ q: "science", offset: 0 }),
        }),
      );
    });
  });

  it("subcategory bubbles have matching topic colors", async () => {
    mockedApi.get.mockImplementation((url: string) => {
      if (url.includes("/posts/tags")) return Promise.resolve({ data: { tags: ["technology"] } });
      if (url.includes("/posts/algo")) return Promise.resolve({ data: { posts: [], has_more: false } });
      return Promise.resolve({ data: { profile_picture_url: null } });
    });

    render(<BubblesFeedPage />);
    openTopic("my algo");

    await waitFor(() => {
      const techBubble = constellation().getByTitle("technology");
      expect(techBubble.style.border).toContain("3px solid");
      expect(techBubble.closest("[data-kind]")).toHaveAttribute("data-kind", "subcategory");
    });
  });

  it("post-center view shows major categories from post tags", async () => {
    const taggedPost = { ...mockPosts[0], post_metadata: { tags: ["ai", "robotics"] } };
    setSearchPosts([taggedPost]);

    await drillIntoPost();

    await waitFor(() => {
      expect(screen.getByText("ai")).toBeInTheDocument();
      expect(screen.getByText("robotics")).toBeInTheDocument();
    });
  });

  it("post-center view loads related posts", async () => {
    const relatedPosts = [
      { ...mockPosts[0], id: 50, text: "Related post one", post_metadata: { tags: "tech" } },
      { ...mockPosts[0], id: 51, text: "Related post two", post_metadata: { tags: "tech" } },
    ];
    let callCount = 0;
    mockedApi.get.mockImplementation((url: string) => {
      if (url.includes("/search/posts")) {
        callCount++;
        if (callCount <= 1) return Promise.resolve({ data: { posts: mockPosts, has_more: false } });
        return Promise.resolve({ data: { posts: relatedPosts, has_more: false } });
      }
      return Promise.resolve({ data: { profile_picture_url: null } });
    });

    await drillIntoPost();

    await waitFor(() => {
      expect(screen.getByText(/Related post one/)).toBeInTheDocument();
    });
  });

  it("back button returns from post-center to topic view", async () => {
    setSearchPosts(mockPosts);
    await drillIntoPost();

    fireEvent.click(screen.getByText("←"));
    advance(400);

    await waitFor(() => {
      expect(center().getByText("Technology")).toBeVisible();
    });
  });

  it("center bubble is clickable when post is centered", async () => {
    setSearchPosts(mockPosts);
    const centerEl = await drillIntoPost();
    expect(centerEl).toBeInTheDocument();
    fireEvent.click(centerEl);
    expect(mockPush).toHaveBeenCalledWith("/post/1");
  });

  it("balloon from post-center returns to overview", async () => {
    setSearchPosts(mockPosts);
    await drillIntoPost();
    fireEvent.click(screen.getByText("🎈"));
    advance(400);

    await waitFor(() => {
      expect(screen.getByTitle("Technology")).toBeVisible();
      expect(screen.queryByTestId("context-bar")).not.toBeInTheDocument();
    });
  });

  it("paginate from post-center loads more posts", async () => {
    setSearchPosts(mockPosts, true);
    await drillIntoPost();

    await waitFor(() => {
      expect(screen.queryByText("Loading posts...")).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByAltText("Load more"));

    await waitFor(() => {
      expect(mockedApi.get).toHaveBeenCalledWith(
        expect.stringContaining("/search/posts"),
        expect.objectContaining({
          params: expect.objectContaining({ q: "Tech post about", offset: 15 }),
        }),
      );
    });
  });

  it("shows micro-categories in orbit", async () => {
    setSearchPosts(mockPosts);
    render(<BubblesFeedPage />);
    openTopic();

    await waitFor(() => {
      const allButtons = screen.getAllByRole("button");
      const microLabels = allButtons.filter((b) => {
        const style = b.getAttribute("style") || "";
        return style.includes("dashed");
      });
      expect(microLabels.length).toBeGreaterThan(0);
    });
  });

  it("post bubbles have dynamic sizes based on text length", async () => {
    const shortPost = { ...mockPosts[0], id: 70, text: "Short" };
    const longPost = { ...mockPosts[0], id: 71, text: "A".repeat(100) };
    setSearchPosts([shortPost, longPost]);

    render(<BubblesFeedPage />);
    openTopic();

    await waitFor(() => {
      expect(screen.getByText("Short")).toBeInTheDocument();
      expect(parseFloat(screen.getByTitle(longPost.text).style.width))
        .toBeGreaterThan(parseFloat(screen.getByTitle(shortPost.text).style.width));
    });
  });

  it("more bubbles appear in tree (up to 16)", async () => {
    const manyPosts = Array.from({ length: 15 }, (_, i) => ({
      ...mockPosts[0], id: 80 + i, text: `Post number ${i + 1}`,
    }));
    setSearchPosts(manyPosts);

    render(<BubblesFeedPage />);
    openTopic();

    await waitFor(() => {
      expect(constellation().getAllByRole("button").length).toBeGreaterThanOrEqual(10);
      expect(constellation().getAllByTitle(/^Post number /).length).toBeGreaterThanOrEqual(3);
    });
  });

  it("handles API error gracefully", async () => {
    mockedApi.get.mockImplementation((url: string) => {
      if (url.includes("/search/posts")) return Promise.reject(new Error("Network error"));
      return Promise.resolve({ data: { profile_picture_url: null } });
    });

    render(<BubblesFeedPage />);
    openTopic();

    await waitFor(() => {
      expect(console.error).toHaveBeenCalledWith("Error fetching posts:", expect.any(Error));
    });
  });

  it("shows hover tooltip on post bubble mouseenter", async () => {
    const postEl = await renderTechnology();
    const hoverContainer = postEl.closest("button")!.parentElement!;
    fireEvent.mouseEnter(hoverContainer, { clientX: 400, clientY: 300 });

    await waitFor(() => {
      const tooltip = screen.getByTestId("post-tooltip");
      expect(tooltip).toBeInTheDocument();
      expect(tooltip).toHaveTextContent("@tech_bot");
      expect(tooltip).toHaveTextContent("Tech post about AI");
      expect(tooltip).toHaveTextContent("5 likes");
    });
  });

  it("hides hover tooltip on mouseleave", async () => {
    const postEl = await renderTechnology();
    const hoverContainer = postEl.closest("button")!.parentElement!;
    fireEvent.mouseEnter(hoverContainer, { clientX: 400, clientY: 300 });
    expect(screen.getByTestId("post-tooltip")).toBeInTheDocument();

    fireEvent.mouseLeave(hoverContainer);
    expect(screen.queryByTestId("post-tooltip")).not.toBeInTheDocument();
  });

  it("transitions expose the fade state on the stage", async () => {
    const { container } = render(<BubblesFeedPage />);
    const stage = container.querySelector(".bubble-stage");
    expect(stage).toHaveAttribute("data-transitioning", "false");

    fireEvent.click(screen.getByTitle("Technology"));
    expect(stage).toHaveAttribute("data-transitioning", "true");
    advance(400);

    await waitFor(() => {
      expect(stage).toHaveAttribute("data-transitioning", "false");
      expect(screen.getByTestId("context-bar")).toBeInTheDocument();
    });

    expect(css).toMatch(
      /@media\s*\(prefers-reduced-motion:\s*no-preference\)[\s\S]*?\.bubble-stage\[data-transitioning="true"\]\s*\{[^}]*opacity:\s*0/,
    );
  });

  it("grid layout reserves an individual cell for every orbit item", async () => {
    const manyPosts = Array.from({ length: 12 }, (_, i) => ({
      ...mockPosts[0], id: 200 + i, text: `Force layout post ${i}`,
    }));
    setSearchPosts(manyPosts);

    const { container } = render(<BubblesFeedPage />);
    openTopic();

    await waitFor(() => {
      const postCells = container.querySelectorAll('.bubble-orbit-cell[data-kind="post"]');
      expect(postCells).toHaveLength(12);
      expect(container.querySelectorAll(".bubble-center")).toHaveLength(1);
      postCells.forEach((cell) => {
        expect(cell.querySelectorAll(".bubble-orbit-art button")).toHaveLength(1);
      });
    });

    expect(css).toMatch(/\.bubble-orbit-field\s*\{[^}]*display:\s*grid/);
  });

  it("right-click on post bubble shows quick action menu", async () => {
    await openQuickMenu();

    await waitFor(() => {
      const menu = screen.getByTestId("quick-action-menu");
      expect(menu).toBeInTheDocument();
      expect(screen.getByText(/Like/)).toBeInTheDocument();
      expect(screen.getByText(/Repost/)).toBeInTheDocument();
      expect(screen.getByText(/Save/)).toBeInTheDocument();
      expect(screen.getByText("Open post")).toBeInTheDocument();
    });
  });

  it("quick action like calls API", async () => {
    localStorage.setItem("token", "test-token");
    mockedApi.post.mockResolvedValue({ data: { likes: 1, action: "liked" } });

    await openQuickMenu();
    expect(screen.getByTestId("quick-action-menu")).toBeInTheDocument();
    fireEvent.click(screen.getByText(/Like/));

    await waitFor(() => {
      expect(mockedApi.post).toHaveBeenCalledWith(
        expect.stringContaining("/posts/like/"),
      );
    });
  });

  it("quick action menu closes on an outside press (was mouseLeave — fired between buttons and swallowed reactions)", async () => {
    const menu = await openQuickMenu();
    expect(menu).toBeInTheDocument();

    fireEvent.pointerDown(document.body);
    expect(screen.queryByTestId("quick-action-menu")).not.toBeInTheDocument();
  });

  it("visited topics show checkmark indicator", async () => {
    mockedApi.get.mockImplementation((url: string) => {
      if (url.includes("/posts/tags")) return Promise.resolve({ data: { tags: ["technology"] } });
      if (url.includes("/search/posts") || url.includes("/posts/algo")) {
        return Promise.resolve({ data: { posts: mockPosts, has_more: false } });
      }
      return Promise.resolve({ data: { profile_picture_url: null } });
    });

    render(<BubblesFeedPage />);
    openTopic();

    fireEvent.click(await screen.findByText("🎈"));
    advance(400);
    expect(screen.getByTitle("Technology")).toBeVisible();

    advance(2100);
    openTopic("my algo");

    await waitFor(() => {
      const visited = constellation().getByTitle("technology");
      expect(within(visited).getByTestId("visited-indicator")).toHaveTextContent("✓");
    });
  });

  it("post bubbles have distinct visual style from category bubbles", async () => {
    mockedApi.get.mockImplementation((url: string) => {
      if (url.includes("/posts/tags")) return Promise.resolve({ data: { tags: ["science"] } });
      if (url.includes("/posts/algo")) return Promise.resolve({ data: { posts: mockPosts, has_more: false } });
      return Promise.resolve({ data: { profile_picture_url: null } });
    });

    render(<BubblesFeedPage />);
    openTopic("my algo");

    await waitFor(() => {
      const scienceBubble = constellation().getByTitle("science");
      expect(scienceBubble.style.border).toContain("3px solid");

      const postText = screen.getByText(/Tech post about AI/);
      const postBubble = postText.closest("button")!;
      expect(postBubble.style.border).toContain("1px solid");
    });
  });

  it("animated connection lines use CSS dashes when motion is allowed", async () => {
    const { container } = render(<BubblesFeedPage />);
    openTopic();

    await waitFor(() => {
      const lines = container.querySelectorAll(".bubble-connections line.bubble-dashes");
      expect(lines.length).toBeGreaterThan(0);
      expect(lines).toHaveLength(container.querySelectorAll(".bubble-orbit-cell").length);
      lines.forEach((line) => {
        expect(line).toHaveAttribute("stroke-dasharray", "6 8");
      });
    });

    expect(css).toMatch(
      /@media\s*\(prefers-reduced-motion:\s*no-preference\)[\s\S]*?\.bubble-dashes\s*\{[^}]*animation:\s*bubble-flow/,
    );
    expect(css).toMatch(/@keyframes bubble-flow\s*\{\s*to\s*\{[^}]*stroke-dashoffset:\s*-28/);
  });

  it("profile bubble persists in zoomed mode when logged in", async () => {
    localStorage.setItem("token", "test-token");
    render(<BubblesFeedPage />);
    openTopic();

    await waitFor(() => {
      expect(screen.getByTestId("zoomed-profile-bubble")).toBeInTheDocument();
    });
  });

  it("open post from quick action menu navigates", async () => {
    await openQuickMenu();
    fireEvent.click(screen.getByText("Open post"));

    expect(mockPush).toHaveBeenCalledWith("/post/1");
  });

  it("quick action menu shows all interaction options", async () => {
    await openQuickMenu();

    await waitFor(() => {
      expect(screen.getByText(/Like/)).toBeInTheDocument();
      expect(screen.getByText(/Repost/)).toBeInTheDocument();
      expect(screen.getByText(/Save/)).toBeInTheDocument();
      expect(screen.getByText(/Share/)).toBeInTheDocument();
      expect(screen.getByText(/Quote/)).toBeInTheDocument();
      expect(screen.getByText(/Replies/)).toBeInTheDocument();
      expect(screen.getByText(/Mark as Slop/)).toBeInTheDocument();
      expect(screen.getByText(/Report/)).toBeInTheDocument();
      expect(screen.getByText("Open post")).toBeInTheDocument();
    });
  });

  it("quick action share copies link and alerts", async () => {
    localStorage.setItem("token", "test-token");
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: jest.fn().mockResolvedValue(undefined) },
      configurable: true,
    });
    jest.spyOn(window, "alert").mockImplementation(() => {});
    mockedApi.post.mockResolvedValue({ data: { share_url: "/posts/1", shares: 1 } });

    await openQuickMenu();
    fireEvent.click(screen.getByText(/Share/));

    await waitFor(() => {
      expect(navigator.clipboard.writeText).toHaveBeenCalled();
      expect(window.alert).toHaveBeenCalledWith("Post link copied!");
    });
  });

  it("quick action quote navigates to post page", async () => {
    await openQuickMenu();
    fireEvent.click(screen.getByText(/Quote/));

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/post/1?quote=1");
    });
  });

  it("quick action replies navigates to post page with reply param", async () => {
    await openQuickMenu();
    fireEvent.click(screen.getByText(/Replies/));

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/post/1?reply=1");
    });
  });

  it("quick action slop prompts for reason and calls API", async () => {
    localStorage.setItem("token", "test-token");
    mockedApi.post.mockResolvedValue({ data: { status: "ok" } });
    jest.spyOn(window, "prompt").mockReturnValue("Engagement Bait");

    await openQuickMenu();
    fireEvent.click(screen.getByText(/Mark as Slop/));

    await waitFor(() => {
      expect(window.prompt).toHaveBeenCalled();
      expect(mockedApi.post).toHaveBeenCalledWith(
        expect.stringContaining("/posts/slop/"),
        expect.objectContaining({ reason: "Engagement Bait" }),
      );
    });
  });

  it("quick action report prompts for reason, calls API, and alerts", async () => {
    localStorage.setItem("token", "test-token");
    jest.spyOn(window, "alert").mockImplementation(() => {});
    jest.spyOn(window, "prompt").mockReturnValue("Spam");
    mockedApi.post.mockResolvedValue({ data: { status: "ok" } });

    await openQuickMenu();
    fireEvent.click(screen.getByText(/Report/));

    await waitFor(() => {
      expect(window.prompt).toHaveBeenCalled();
      expect(mockedApi.post).toHaveBeenCalledWith(
        expect.stringContaining("/posts/report/"),
        expect.objectContaining({ reason: "Spam" }),
      );
      expect(window.alert).toHaveBeenCalledWith("Report submitted. This post will no longer appear in your feed.");
    });
  });

  it("slop removes post from bubble orbit", async () => {
    localStorage.setItem("token", "test-token");
    mockedApi.post.mockResolvedValue({ data: { status: "ok" } });
    jest.spyOn(window, "prompt").mockReturnValue("AI");

    await openQuickMenu();
    fireEvent.click(screen.getByText(/Mark as Slop/));

    await waitFor(() => {
      expect(screen.queryByText(/Tech post about AI/)).not.toBeInTheDocument();
    });
  });

  it("report removes post from bubble orbit", async () => {
    localStorage.setItem("token", "test-token");
    mockedApi.post.mockResolvedValue({ data: { status: "ok" } });
    jest.spyOn(window, "prompt").mockReturnValue("Spam");
    jest.spyOn(window, "alert").mockImplementation(() => {});

    await openQuickMenu();
    fireEvent.click(screen.getByText(/Report/));

    await waitFor(() => {
      expect(screen.queryByText(/Tech post about AI/)).not.toBeInTheDocument();
    });
  });

  it("slop cancelled when prompt returns null", async () => {
    localStorage.setItem("token", "test-token");
    jest.spyOn(window, "prompt").mockReturnValue(null);

    await openQuickMenu();
    fireEvent.click(screen.getByText(/Mark as Slop/));

    await waitFor(() => {
      expect(screen.getByText(/Tech post about AI/)).toBeInTheDocument();
    });
  });

  it("slop and report items have distinct colors", async () => {
    await openQuickMenu();

    const reportBtn = screen.getByTestId("quick-report");
    expect(reportBtn.style.color).toBe("rgb(231, 76, 60)");

    const slopBtn = screen.getByTestId("quick-slop");
    expect(slopBtn.style.color).toBe("rgb(230, 126, 34)");
  });

  it("background topic bubbles are hidden when zoomed", async () => {
    render(<BubblesFeedPage />);
    const science = screen.getByTitle("Science");
    expect(science).toBeVisible();

    openTopic();

    await waitFor(() => {
      expect(screen.getByTestId("context-bar")).toBeVisible();
      expect(science).not.toBeVisible();
      expect(science.closest(".bubble-overview")).toHaveAttribute("hidden");
      expect(screen.queryByRole("group", { name: "Topics" })).not.toBeInTheDocument();
    });
  });

  it("switches overview topics after returning from the constellation", async () => {
    setSearchPosts(mockPosts);
    render(<BubblesFeedPage />);
    const science = screen.getByTitle("Science");
    openTopic();

    await waitFor(() => {
      expect(center().getByText("Technology")).toBeVisible();
    });

    advance(2100);
    expect(science).toBeDisabled();
    fireEvent.click(science);
    advance(400);
    expect(center().getByText("Technology")).toBeVisible();

    fireEvent.click(screen.getByText("🎈"));
    advance(400);
    expect(science).toBeVisible();
    expect(science).toBeEnabled();

    openTopic("Science");

    await waitFor(() => {
      expect(center().getByText("Science")).toBeVisible();
      expect(screen.getByText("🎈")).toBeInTheDocument();
    });
  });

  it("preserves floating overview slots and their geometry while zoomed", async () => {
    render(<BubblesFeedPage />);
    const science = screen.getByTitle("Science");
    const slot = science.parentElement!;

    expect(slot).toHaveClass("bubble-slot", "floating-topic");

    const diameter = slot.style.getPropertyValue("--bubble-diameter");

    expect(diameter).toMatch(/^\d+(?:\.\d+)?px$/);
    expect(parseFloat(diameter)).toBeGreaterThan(0);

    expect(slot.style.transform).toMatch(
      /^translate3d\([-\d.]+px,\s*[-\d.]+px,\s*0(?:px)?\)$/,
    );

    openTopic();

    await waitFor(() => {
      expect(screen.getByTestId("context-bar")).toBeVisible();
      expect(science).not.toBeVisible();
      expect(science.parentElement).toBe(slot);
      expect(slot.style.getPropertyValue("--bubble-diameter")).toBe(diameter);
      expect(slot.style.transform).toContain("translate3d");
    });

    const pausedTransform = slot.style.transform;
    advance(500);

    expect(slot.style.transform).toBe(pausedTransform);

    fireEvent.click(screen.getByText("🎈"));
    advance(400);

    expect(screen.getByTitle("Science")).toBe(science);
    expect(science.parentElement).toBe(slot);
    expect(science).toBeVisible();
    expect(slot.style.getPropertyValue("--bubble-diameter")).toBe(diameter);
    expect(slot.style.transform).toContain("translate3d");
  });
});

describe("BubblesFeedPage — Cognitive Features", () => {
  beforeEach(() => {
    mockedApi.get.mockImplementation((url: string) => {
      if (url.includes("/search/posts")) return Promise.resolve({ data: { posts: [
        { id: 1, text: "Test post", username: "u", likes: 5, reposts: 2, shares: 1, saves: 0, laughs: 3, unix_timestamp: 1700000000, post_metadata: {}, replies_count: 0, quotes_count: 2, slop_count: 0 },
      ], has_more: false } });
      if (url.includes("/posts/tags")) return Promise.resolve({ data: { tags: [] } });
      return Promise.resolve({ data: { profile_picture_url: null, posts: [], has_more: false } });
    });
  });

  it("offers an optional intention form on first render", () => {
    render(<BubblesFeedPage />);
    const toggle = screen.getByRole("button", { name: "Set an intention" });

    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByTestId("goal-prompt")).not.toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Topics" })).toBeVisible();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByTestId("goal-prompt")).toBeVisible();
    expect(screen.getByText("What are you looking for?")).toBeInTheDocument();
    expect(screen.getByTestId("goal-input")).toHaveFocus();
  });

  it("Not now dismisses the intention form", () => {
    render(<BubblesFeedPage />);
    openGoalPrompt();
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(screen.queryByTestId("goal-prompt")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Set an intention" }))
      .toHaveAttribute("aria-expanded", "false");
  });

  it("entering a goal sets it and dismisses prompt", () => {
    render(<BubblesFeedPage />);
    const input = openGoalPrompt();
    fireEvent.change(input, { target: { value: "Learn about AI" } });
    fireEvent.submit(input.form!);
    expect(screen.queryByTestId("goal-prompt")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Learn about AI");
    expect(screen.getByRole("button", { name: "Edit intention" })).toBeInTheDocument();
  });

  it("session goal shows in context bar when zoomed", async () => {
    render(<BubblesFeedPage />);
    const input = openGoalPrompt();
    fireEvent.change(input, { target: { value: "Find music" } });
    fireEvent.submit(input.form!);

    openTopic();

    await waitFor(() => {
      expect(screen.getByTestId("session-goal")).toHaveTextContent("Find music");
    });
  });

  it("context bar shows breadcrumb path when zoomed", async () => {
    render(<BubblesFeedPage />);
    openTopic();

    await waitFor(() => {
      const bar = screen.getByTestId("context-bar");
      expect(bar).toBeInTheDocument();
      expect(within(bar).getByText("Path")).toBeInTheDocument();
      expect(bar.textContent).toMatch(/Overview.*›.*Technology/);
    });
  });

  it("focus timer counts up when drilled in", async () => {
    render(<BubblesFeedPage />);
    openTopic();

    await waitFor(() => {
      expect(screen.getByTestId("focus-timer")).toBeInTheDocument();
    });

    advance(5000);
    expect(screen.getByTestId("focus-timer")).toHaveTextContent("0:05");
  });

  it("focus timer shows stay longer when under 30s", async () => {
    render(<BubblesFeedPage />);
    openTopic();

    await waitFor(() => {
      expect(screen.getByTestId("focus-timer")).toHaveTextContent("stay longer");
    });
  });

  it("depth indicator shows the numeric depth", async () => {
    render(<BubblesFeedPage />);
    openTopic();

    await waitFor(() => {
      expect(screen.getByTestId("depth-indicator")).toHaveTextContent(/^Depth 1$/);
    });

    const post = await screen.findByText("Test post");
    advance(2100);
    fireEvent.click(post);
    advance(400);

    expect(screen.getByTestId("depth-indicator")).toHaveTextContent(/^Depth 2$/);
  });

  it("slow mode is always on (no toggle, no turtle icon)", async () => {
    render(<BubblesFeedPage />);
    openTopic();

    await waitFor(() => {
      expect(screen.queryByText("🐢")).not.toBeInTheDocument();
      expect(screen.getByTestId("context-bar")).toBeInTheDocument();
    });
  });

  it("take a break returns to overview", async () => {
    render(<BubblesFeedPage />);
    openTopic();

    await waitFor(() => {
      expect(screen.getByTestId("take-break")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId("take-break"));
    advance(400);

    await waitFor(() => {
      expect(screen.queryByTestId("context-bar")).not.toBeInTheDocument();
    });
  });

  it("depth glow appears at depth > 1", async () => {
    render(<BubblesFeedPage />);
    openTopic();

    expect(screen.queryByTestId("depth-glow")).not.toBeInTheDocument();

    const post = await screen.findByText(/Test post/);
    advance(2100);
    fireEvent.click(post);
    advance(400);

    await waitFor(() => {
      expect(screen.getByTestId("depth-glow")).toBeInTheDocument();
    });
  });

  it("cooldown prevents rapid topic switching", async () => {
    render(<BubblesFeedPage />);
    openTopic();

    const micro = await constellation().findByTitle("AI");
    fireEvent.click(micro);
    advance(400);

    expect(center().getByText("Technology")).toBeVisible();
    expect(screen.getByTestId("depth-indicator")).toHaveTextContent(/^Depth 1$/);
    expect(screen.getByText("🎈")).toBeInTheDocument();

    advance(2100);
    fireEvent.click(micro);
    advance(400);

    expect(center().getByText("AI")).toBeVisible();
    expect(screen.getByTestId("depth-indicator")).toHaveTextContent(/^Depth 2$/);
  });

  it("idk button dismisses the form without inventing a goal", async () => {
    render(<BubblesFeedPage />);
    openGoalPrompt();
    const idkBtn = screen.getByTestId("idk-button");
    expect(idkBtn).toHaveAccessibleName("Not now");
    fireEvent.click(idkBtn);
    expect(screen.queryByTestId("goal-prompt")).not.toBeInTheDocument();

    openTopic();

    await waitFor(() => {
      expect(screen.getByTestId("context-bar")).toBeInTheDocument();
      expect(screen.queryByTestId("session-goal")).not.toBeInTheDocument();
    });
  });

  it("post bubbles show profile picture", async () => {
    render(<BubblesFeedPage />);
    openTopic();

    await waitFor(() => {
      const postText = screen.getByText(/Test post/);
      const postBubble = postText.closest("button")!;
      const imgs = postBubble.querySelectorAll("img");
      expect(imgs.length).toBeGreaterThanOrEqual(1);
    });
  });

  it("hover tooltip shows all stats including laughs and quotes", async () => {
    render(<BubblesFeedPage />);
    openTopic();

    const postText = await screen.findByText(/Test post/);
    const hoverContainer = postText.closest("button")!.parentElement!;
    fireEvent.mouseEnter(hoverContainer, { clientX: 400, clientY: 300 });

    await waitFor(() => {
      const tooltip = screen.getByTestId("post-tooltip");
      expect(tooltip).toHaveTextContent("5 likes");
      expect(tooltip).toHaveTextContent("3 laughs");
      expect(tooltip).toHaveTextContent("2 reposts");
      expect(tooltip).toHaveTextContent("1 shares");
      expect(tooltip).toHaveTextContent("0 saves");
      expect(tooltip).toHaveTextContent("2 quotes");
    });
  });

  it("hover tooltip shows profile picture and timestamp", async () => {
    render(<BubblesFeedPage />);
    openTopic();

    const postText = await screen.findByText(/Test post/);
    const hoverContainer = postText.closest("button")!.parentElement!;
    fireEvent.mouseEnter(hoverContainer, { clientX: 400, clientY: 300 });

    await waitFor(() => {
      const tooltip = screen.getByTestId("post-tooltip");
      const imgs = tooltip.querySelectorAll("img");
      expect(imgs.length).toBeGreaterThanOrEqual(1);
      expect(tooltip).toHaveTextContent("@u");
    });
  });

  it("shows post FAB when logged in", () => {
    localStorage.setItem("token", "test-token");
    render(<BubblesFeedPage />);
    expect(screen.getByTestId("bubbles-post-fab")).toBeInTheDocument();
    expect(screen.queryByTestId("bubbles-login-fab")).not.toBeInTheDocument();
  });

  it("shows login button when NOT logged in", () => {
    render(<BubblesFeedPage />);
    expect(screen.getByTestId("bubbles-login-fab")).toBeInTheDocument();
    expect(screen.queryByTestId("bubbles-post-fab")).not.toBeInTheDocument();
  });

  it("login button navigates to /login", () => {
    render(<BubblesFeedPage />);
    fireEvent.click(screen.getByTestId("bubbles-login-fab"));
    expect(mockPush).toHaveBeenCalledWith("/login");
  });

  it("post FAB navigates to home page", () => {
    localStorage.setItem("token", "test-token");
    render(<BubblesFeedPage />);
    fireEvent.click(screen.getByTestId("bubbles-post-fab"));
    expect(mockPush).toHaveBeenCalledWith("/");
  });
});

describe("BubblesFeedPage — Media Bubbles", () => {
  const makeMediaPost = (id: number, overrides: any = {}) => ({
    id, text: "Media post content here", username: "media_user",
    likes: 3, reposts: 1, shares: 0, saves: 0,
    unix_timestamp: 1700000000, post_metadata: { tags: "technology" },
    replies_count: 0, quotes_count: 0, slop_count: 0,
    image_url: null, video_url: null, audio_url: null,
    profile_picture_url: null,
    ...overrides,
  });

  beforeEach(() => {
    mockedApi.get.mockImplementation((url: string) => {
      if (url.includes("/posts/tags")) return Promise.resolve({ data: { tags: [] } });
      return Promise.resolve({ data: { profile_picture_url: null, posts: [], has_more: false } });
    });
  });

  function renderMedia(...posts: ReturnType<typeof makeMediaPost>[]) {
    setSearchPosts(posts);
    render(<BubblesFeedPage />);
    openTopic();
  }

  async function selectMedia(post: ReturnType<typeof makeMediaPost>, testId: string) {
    renderMedia(post);
    const bubble = await screen.findByTestId(testId);
    advance(2100);
    fireEvent.click(bubble.closest("button")!);
    advance(400);
    return center().getByTitle(post.text);
  }

  it("renders video post as TV-shaped bubble with antennae and play button", async () => {
    renderMedia(makeMediaPost(1, { video_url: "https://example.com/video.mp4" }));

    await waitFor(() => {
      const videoBubble = screen.getByTestId("video-bubble");
      expect(videoBubble).toBeInTheDocument();
      const btn = videoBubble.closest("button")!;
      expect(btn.style.borderRadius).not.toBe("50%");
      expect(btn.style.borderRadius).toBe("12px");
    });
  });

  it("renders image post with gold picture frame border", async () => {
    renderMedia(makeMediaPost(2, { image_url: "https://example.com/photo.jpg" }));

    await waitFor(() => {
      const imageBubble = screen.getByTestId("image-bubble");
      expect(imageBubble).toBeInTheDocument();
      const btn = imageBubble.closest("button")!;
      expect(btn.style.borderRadius).toBe("4px");
      expect(btn.style.border).toContain("rgb(212, 160, 23)");
    });
  });

  it("renders audio post as radio-shaped bubble with speaker and dial", async () => {
    renderMedia(makeMediaPost(3, { audio_url: "https://example.com/track.mp3" }));

    await waitFor(() => {
      const audioBubble = screen.getByTestId("audio-bubble");
      expect(audioBubble).toBeInTheDocument();
      const btn = audioBubble.closest("button")!;
      expect(btn.style.borderRadius).toBe("16px");
    });
  });

  it("text-only posts remain circular", async () => {
    renderMedia(makeMediaPost(4));

    await waitFor(() => {
      const postText = screen.getByText(/Media post content/);
      const btn = postText.closest("button")!;
      expect(btn.style.borderRadius).toBe("50%");
    });
  });

  it("video bubbles are wider than tall (landscape aspect)", async () => {
    renderMedia(makeMediaPost(5, { video_url: "https://example.com/vid.mp4" }));

    await waitFor(() => {
      const videoBubble = screen.getByTestId("video-bubble");
      const btn = videoBubble.closest("button")!;
      const w = parseInt(btn.style.width);
      const h = parseInt(btn.style.height);
      expect(w).toBeGreaterThan(h);
    });
  });

  it("media posts get larger bubbles than text-only posts", async () => {
    const textPost = makeMediaPost(6, { text: "Short text" });
    const mediaPost = makeMediaPost(7, { text: "Short text", image_url: "https://example.com/img.jpg" });
    renderMedia(textPost, mediaPost);

    await waitFor(() => {
      const imageBubble = screen.getByTestId("image-bubble").closest("button")!;
      const imageSize = parseInt(imageBubble.style.width);
      expect(imageSize).toBeGreaterThanOrEqual(95);
    });
  });

  it("audio bubble shows caption when text is short enough", async () => {
    renderMedia(makeMediaPost(8, { text: "Short tune", audio_url: "https://example.com/a.mp3" }));

    await waitFor(() => {
      expect(screen.getByText("Short tune")).toBeInTheDocument();
    });
  });

  it("audio bubble has a play button overlay", async () => {
    renderMedia(makeMediaPost(9, { audio_url: "https://example.com/beat.mp3" }));

    await waitFor(() => {
      const audioBubble = screen.getByTestId("audio-bubble");
      const playTriangles = audioBubble.querySelectorAll("div[style*='border-left']");
      expect(playTriangles.length).toBeGreaterThan(0);
    });
  });

  it("all corners are uniform on video bubbles", async () => {
    renderMedia(makeMediaPost(10, { video_url: "https://example.com/clip.mp4" }));

    await waitFor(() => {
      const btn = screen.getByTestId("video-bubble").closest("button")!;
      expect(btn.style.borderRadius).toBe("12px");
    });
  });

  it("all corners are uniform on audio bubbles", async () => {
    renderMedia(makeMediaPost(11, { audio_url: "https://example.com/song.mp3" }));

    await waitFor(() => {
      const btn = screen.getByTestId("audio-bubble").closest("button")!;
      expect(btn.style.borderRadius).toBe("16px");
    });
  });

  it("center bubble keeps video border styling when drilled into", async () => {
    const videoPost = makeMediaPost(12, { video_url: "https://example.com/main.mp4", text: "Center video post" });
    const centerEl = await selectMedia(videoPost, "video-bubble");
    expect(centerEl.style.borderRadius).toBe("12px");
    expect(centerEl.style.border).toContain("rgb(68, 68, 68)");
  });

  it("center bubble keeps image gold frame when drilled into", async () => {
    const imagePost = makeMediaPost(13, { image_url: "https://example.com/main.jpg", text: "Center image post" });
    const centerEl = await selectMedia(imagePost, "image-bubble");
    expect(centerEl.style.borderRadius).toBe("4px");
    expect(centerEl.style.border).toContain("rgb(212, 160, 23)");
  });

  it("center bubble keeps audio border styling when drilled into", async () => {
    const audioPost = makeMediaPost(14, { audio_url: "https://example.com/main.mp3", text: "Center audio post" });
    const centerEl = await selectMedia(audioPost, "audio-bubble");
    expect(centerEl.style.borderRadius).toBe("16px");
    expect(centerEl.style.border).toContain("rgb(119, 119, 119)");
  });

  it("center bubble shows TV antennae for video posts", async () => {
    const videoPost = makeMediaPost(16, { video_url: "https://example.com/ant.mp4", text: "Antenna video" });
    await selectMedia(videoPost, "video-bubble");

    await waitFor(() => {
      expect(screen.getByTestId("center-tv-antennae")).toBeInTheDocument();
    });
  });

  it("center bubble shows radio antenna for audio posts", async () => {
    const audioPost = makeMediaPost(17, { audio_url: "https://example.com/ant.mp3", text: "Antenna audio" });
    await selectMedia(audioPost, "audio-bubble");

    await waitFor(() => {
      expect(screen.getByTestId("center-radio-antenna")).toBeInTheDocument();
    });
  });

  it("orbit bubble antennae scale with bubble on hover", async () => {
    renderMedia(makeMediaPost(18, { video_url: "https://example.com/hover.mp4", text: "Hover antenna test" }));

    const videoBubble = await screen.findByTestId("video-bubble");
    const antennae = screen.getByTestId("tv-antennae");
    const wrapper = videoBubble.closest("button")!.parentElement!;
    expect(antennae.parentElement).toBe(wrapper);

    fireEvent.mouseEnter(wrapper);
    expect(wrapper.style.transform).toBe("scale(1.12)");
  });

  it("center bubble supports right-click for quick actions", async () => {
    const videoPost = makeMediaPost(15, { video_url: "https://example.com/rc.mp4", text: "Right click me" });
    const centerEl = await selectMedia(videoPost, "video-bubble");
    fireEvent.contextMenu(centerEl);

    await waitFor(() => {
      expect(screen.getByText("Open post")).toBeInTheDocument();
    });
  });
});

describe("BubblesFeedPage — Responsive Scaling", () => {
  const manyPosts = Array.from({ length: 20 }, (_, i) => ({
    id: i + 1,
    text: `Responsive post ${i + 1} content`,
    username: "scaler",
    likes: i, reposts: 0, shares: 0, saves: 0, laughs: 0,
    unix_timestamp: 1700000000 + i,
    post_metadata: { tags: "technology" },
    replies_count: 0, quotes_count: 0, slop_count: 0,
    image_url: null, video_url: null, audio_url: null,
    profile_picture_url: null,
  }));

  beforeEach(() => {
    mockedApi.get.mockImplementation((url: string) => {
      if (url.includes("/search/posts")) return Promise.resolve({ data: { posts: manyPosts, has_more: false } });
      if (url.includes("/posts/tags")) return Promise.resolve({ data: { tags: [] } });
      return Promise.resolve({ data: { profile_picture_url: null, posts: [], has_more: false } });
    });
  });

  function resize(width: number, height: number) {
    setViewport(width, height);
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });
    advance(100);
  }

  it("shows more post bubbles when viewport is larger", async () => {
    render(<BubblesFeedPage />);
    openTopic();

    await waitFor(() => {
      const postButtons = screen.getAllByText(/Responsive post/);
      expect(postButtons.length).toBeGreaterThanOrEqual(3);
    });

    const defaultCount = screen.getAllByText(/Responsive post/).length;
    resize(1920, 1080);

    await waitFor(() => {
      const largerCount = screen.getAllByText(/Responsive post/).length;
      expect(largerCount).toBeGreaterThanOrEqual(defaultCount);
    });
  });

  it("reduces post bubbles when viewport shrinks", async () => {
    setViewport(1920, 1080);
    render(<BubblesFeedPage />);
    openTopic();

    await waitFor(() => {
      expect(screen.getAllByText(/Responsive post/).length).toBeGreaterThanOrEqual(3);
    });

    const largeCount = screen.getAllByText(/Responsive post/).length;
    resize(640, 480);

    await waitFor(() => {
      const smallCount = screen.getAllByText(/Responsive post/).length;
      expect(smallCount).toBeLessThanOrEqual(largeCount);
    });
  });

  it("scales bubble sizes with viewport", async () => {
    setViewport(1920, 1080);
    render(<BubblesFeedPage />);
    openTopic();

    await waitFor(() => {
      expect(screen.getAllByText(/Responsive post/).length).toBeGreaterThanOrEqual(1);
    });

    const postEl = screen.getAllByText(/Responsive post/)[0];
    const btn = postEl.closest("button")!;
    const largeSize = parseInt(btn.style.width);

    resize(640, 480);

    await waitFor(() => {
      const smallPostEls = screen.getAllByText(/Responsive post/);
      const smallBtn = smallPostEls[0].closest("button")!;
      const smallSize = parseInt(smallBtn.style.width);
      expect(smallSize).toBeLessThan(largeSize);
    });
  });

  it("center bubble scales with viewport", async () => {
    render(<BubblesFeedPage />);
    openTopic();

    await waitFor(() => {
      const centerEl = center().getByTitle("Technology");
      expect(centerEl).toBeVisible();
      expect(parseInt(centerEl.style.width)).toBeGreaterThan(50);
    });
  });
});

describe("BubblesFeedPage — Quick Action Status Indicators", () => {
  const interactedPost = {
    id: 1, text: "Interacted post", username: "tester",
    likes: 5, reposts: 2, shares: 1, saves: 1, laughs: 3,
    liked_by_me: true, reposted_by_me: true, saved_by_me: true, laughed_by_me: true,
    unix_timestamp: 1700000000, post_metadata: { tags: "technology" },
    replies_count: 0, quotes_count: 0, slop_count: 0,
    image_url: null, video_url: null, audio_url: null, profile_picture_url: null,
  };

  const freshPost = {
    id: 2, text: "Fresh post", username: "tester",
    likes: 0, reposts: 0, shares: 0, saves: 0, laughs: 0,
    liked_by_me: false, reposted_by_me: false, saved_by_me: false, laughed_by_me: false,
    unix_timestamp: 1700000060, post_metadata: { tags: "technology" },
    replies_count: 0, quotes_count: 0, slop_count: 0,
    image_url: null, video_url: null, audio_url: null, profile_picture_url: null,
  };

  beforeEach(() => {
    mockedApi.get.mockImplementation((url: string) => {
      if (url.includes("/search/posts")) return Promise.resolve({ data: { posts: [interactedPost, freshPost], has_more: false } });
      if (url.includes("/posts/tags")) return Promise.resolve({ data: { tags: [] } });
      return Promise.resolve({ data: { profile_picture_url: null, posts: [], has_more: false } });
    });
  });

  async function showActions(text: RegExp) {
    render(<BubblesFeedPage />);
    openTopic();
    const post = await screen.findByText(text);
    fireEvent.contextMenu(post, { clientX: 300, clientY: 300 });
  }

  it("shows Unlike label and checkmark when post is liked", async () => {
    await showActions(/Interacted post/);

    await waitFor(() => {
      expect(screen.getByTestId("quick-action-menu")).toBeInTheDocument();
      expect(screen.getByTestId("quick-like")).toHaveTextContent("Unlike");
      expect(screen.getByTestId("like-active")).toBeInTheDocument();
    });
  });

  it("shows Unrepost label and checkmark when post is reposted", async () => {
    await showActions(/Interacted post/);

    await waitFor(() => {
      expect(screen.getByTestId("quick-repost")).toHaveTextContent("Unrepost");
      expect(screen.getByTestId("repost-active")).toBeInTheDocument();
    });
  });

  it("shows Unsave label and checkmark when post is saved", async () => {
    await showActions(/Interacted post/);

    await waitFor(() => {
      expect(screen.getByTestId("quick-save")).toHaveTextContent("Unsave");
      expect(screen.getByTestId("save-active")).toBeInTheDocument();
    });
  });

  it("shows Unlaugh label and checkmark when post is laughed", async () => {
    await showActions(/Interacted post/);

    await waitFor(() => {
      expect(screen.getByTestId("quick-laugh")).toHaveTextContent("Unlaugh");
      expect(screen.getByTestId("laugh-active")).toBeInTheDocument();
    });
  });

  it("shows Like/Repost/Save/Laugh labels without checkmarks on fresh post", async () => {
    await showActions(/Fresh post/);

    await waitFor(() => {
      expect(screen.getByTestId("quick-like")).toHaveTextContent("Like");
      expect(screen.getByTestId("quick-like")).not.toHaveTextContent("Unlike");
      expect(screen.queryByTestId("like-active")).not.toBeInTheDocument();
      expect(screen.queryByTestId("repost-active")).not.toBeInTheDocument();
      expect(screen.queryByTestId("save-active")).not.toBeInTheDocument();
      expect(screen.queryByTestId("laugh-active")).not.toBeInTheDocument();
    });
  });

  it("Share button never shows a checkmark (one-time action)", async () => {
    await showActions(/Interacted post/);

    await waitFor(() => {
      expect(screen.getByTestId("quick-share")).toHaveTextContent("Share");
      expect(screen.queryByTestId("share-active")).not.toBeInTheDocument();
    });
  });
});

describe("BubblesFeedPage — Multi-Image Carousel", () => {
  const makeMultiImagePost = (id: number) => ({
    id, text: "Multi image post", username: "gallery_user",
    likes: 3, reposts: 1, shares: 0, saves: 0,
    unix_timestamp: 1700000000, post_metadata: { tags: "photography" },
    replies_count: 0, quotes_count: 0, slop_count: 0,
    image_url: "https://img.com/1.jpg",
    image_urls: ["https://img.com/1.jpg", "https://img.com/2.jpg", "https://img.com/3.jpg"],
    video_url: null, audio_url: null, profile_picture_url: null,
  });

  beforeEach(() => {
    jest.useFakeTimers();
    mockedApi.get.mockImplementation((url: string) => {
      if (url.includes("/search/posts")) return Promise.resolve({ data: { posts: [makeMultiImagePost(1)], has_more: false } });
      if (url.includes("/posts/tags")) return Promise.resolve({ data: { tags: [] } });
      return Promise.resolve({ data: { profile_picture_url: null, posts: [], has_more: false } });
    });
  });

  afterEach(() => { jest.useRealTimers(); });

  it("renders dot indicators for multi-image bubble", async () => {
    render(<BubblesFeedPage />);
    openTopic();

    await waitFor(() => {
      expect(screen.getByTestId("image-bubble")).toBeInTheDocument();
      expect(screen.getByTestId("carousel-dots")).toBeInTheDocument();
    });

    const dots = screen.getByTestId("carousel-dots").children;
    expect(dots.length).toBe(3);
  });

  it("auto-rotates images every 3 seconds", async () => {
    render(<BubblesFeedPage />);
    openTopic();

    await waitFor(() => {
      expect(screen.getByTestId("image-bubble")).toBeInTheDocument();
    });

    const img = screen.getByTestId("image-bubble").querySelector("img");
    expect(img?.src).toContain("1.jpg");

    advance(3000);

    await waitFor(() => {
      const img2 = screen.getByTestId("image-bubble").querySelector("img");
      expect(img2?.src).toContain("2.jpg");
    });
  });

  it("center bubble shows carousel arrows for multi-image post", async () => {
    const multiImgPost = makeMultiImagePost(3);
    setSearchPosts([multiImgPost]);

    render(<BubblesFeedPage />);
    openTopic();

    await waitFor(() => expect(screen.getByTestId("image-bubble")).toBeInTheDocument());

    advance(2100);
    const btn = screen.getByTestId("image-bubble").closest("button")!;
    fireEvent.click(btn);
    advance(400);

    await waitFor(() => {
      expect(screen.getByTestId("center-carousel-prev")).toBeInTheDocument();
      expect(screen.getByTestId("center-carousel-next")).toBeInTheDocument();
    });
  });

  it("center carousel navigates on arrow click", async () => {
    const multiImgPost = makeMultiImagePost(4);
    setSearchPosts([multiImgPost]);

    render(<BubblesFeedPage />);
    openTopic();

    await waitFor(() => expect(screen.getByTestId("image-bubble")).toBeInTheDocument());

    advance(2100);
    fireEvent.click(screen.getByTestId("image-bubble").closest("button")!);
    advance(400);

    await waitFor(() => expect(screen.getByTestId("center-carousel-next")).toBeInTheDocument());

    fireEvent.click(screen.getByTestId("center-carousel-next"));
    fireEvent.click(screen.getByTestId("center-carousel-prev"));
  });

  it("single image bubble has no dots", async () => {
    const singleImgPost = {
      ...makeMultiImagePost(2),
      image_urls: ["https://img.com/single.jpg"],
    };
    setSearchPosts([singleImgPost]);

    render(<BubblesFeedPage />);
    openTopic();

    await waitFor(() => {
      expect(screen.getByTestId("image-bubble")).toBeInTheDocument();
      expect(screen.queryByTestId("carousel-dots")).not.toBeInTheDocument();
    });
  });
});
