/**
 * Tests for /search page
 */
import React from "react";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import api from "@/lib/api";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn(), patch: jest.fn(), interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } }, defaults: { baseURL: "", headers: { common: {} } } } }));
const mockedApi = api as jest.Mocked<typeof api>;

let mockQuery: string | null = "test";
const mockRouter = { push: jest.fn(), replace: jest.fn() };
jest.mock("next/navigation", () => ({
  useSearchParams: () => ({
    get: (key: string) => key === "q" ? mockQuery : null,
  }),
  useRouter: () => mockRouter,
}));
jest.mock("next/link", () => {
  return ({ children, href, ...props }: any) =>
    React.createElement("a", { href, ...props }, children);
});

import SearchPage from "@/app/search/page";
import type { SupportPanelData } from "@/components/safety/SupportPanel";
import { openMore } from "../../../test-utils/postToolbar";
import { forgetSupportPattern } from "@/lib/supportPattern";
import patternFixture from "../../fixtures/supportPattern.json";

// The backend's support pattern, as GET /posts/search/support-pattern serves it.
const servePattern = (pattern = patternFixture.pattern) =>
  mockedApi.get.mockImplementation((url: string) =>
    url === "/posts/search/support-pattern"
      ? Promise.resolve({ data: { pattern, flags: "i" } })
      : Promise.reject(new Error(`unexpected GET ${url}`)));

beforeEach(() => {
  jest.clearAllMocks();
  forgetSupportPattern();
  servePattern();
  localStorage.clear();
  mockQuery = "test";
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

const makePost = (id: number, text: string) => ({
  id, text, username: "user1", profile_picture_url: null,
  image_url: null, video_url: null, audio_url: null, post_metadata: {},
  liked_by_me: false, reposted_by_me: false, is_followed_by_me: false,
  is_me: false, likes: 5, reposts: 2, shares: 1, saves: 0, laughs: 0,
  replies_count: 3, quotes_count: 0, slop_count: 0, saved_by_me: false,
  unix_timestamp: 1700000000, parent_post_id: null, quoted_post: null,
});

const support: SupportPanelData = {
  headline: "You don't have to go through this alone",
  body: "There are people who can listen and help.",
  lines: [{ name: "Samaritans", how: "call", contact: "116 123", url: "" }],
  country: "GB",
  results_withheld: false,
  withheld_note: null,
};

describe("SearchPage", () => {
  it("places support after the search field and before post and user results", async () => {
    mockedApi.post.mockImplementation((url: string) => {
      if (url.includes("/search/users")) {
        return Promise.resolve({ data: { users: [{ username: "listener" }], has_more: false } });
      }
      return Promise.resolve({
        data: { posts: [makePost(1, "Community post")], has_more: false, support },
      });
    });

    render(<SearchPage />);

    const input = screen.getByPlaceholderText("Search posts and users...");
    expect(input).toHaveAttribute("autocomplete", "off");
    const panel = await screen.findByRole("region", { name: support.headline });
    const resultsHeading = screen.getByRole("heading", { name: /Results for/ });
    const post = screen.getByText("Community post");
    expect(input.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(panel.compareDocumentPosition(resultsHeading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(panel.compareDocumentPosition(post) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: /Users/ }));
    const user = await screen.findByText("@listener");
    expect(panel).toBeInTheDocument();
    expect(panel.compareDocumentPosition(user) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("shows support without results or empty states when results are withheld", async () => {
    const note = "We don't show results for this search.";
    mockedApi.post.mockResolvedValue({
      data: {
        posts: [],
        has_more: false,
        support: { ...support, results_withheld: true, withheld_note: note },
      },
    });

    render(<SearchPage />);

    expect(await screen.findByRole("region", { name: support.headline })).toBeInTheDocument();
    expect(screen.getByText(note)).toBeInTheDocument();
    expect(screen.queryByText(/No (posts|users|results) found/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: /Results for/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Users/ })).not.toBeInTheDocument();
    expect(screen.queryByAltText("Load more")).not.toBeInTheDocument();
  });

  it("does not show support for an ordinary search", async () => {
    mockedApi.post.mockResolvedValue({
      data: { posts: [makePost(1, "Ordinary result")], has_more: false, support: null },
    });

    render(<SearchPage />);

    expect(await screen.findByText("Ordinary result")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: support.headline })).not.toBeInTheDocument();
  });

  it("keeps the first page's support when loading more posts", async () => {
    mockedApi.post.mockImplementation((url: string, config) => {
      if (url.includes("/search/posts")) {
        const nextPage = ((config as { offset?: number } | undefined)?.offset ?? 0) > 0;
        return Promise.resolve({
          data: nextPage
            ? { posts: [makePost(2, "Later result")], has_more: false, support: null }
            : { posts: [makePost(1, "Earlier result")], has_more: true, support },
        });
      }
      return Promise.resolve({ data: {} });
    });

    render(<SearchPage />);

    const panel = await screen.findByRole("region", { name: support.headline });
    fireEvent.click(screen.getByAltText("Load more"));
    expect(await screen.findByText("Later result")).toBeInTheDocument();
    expect(screen.getByText("Earlier result")).toBeInTheDocument();
    expect(panel).toBeInTheDocument();
  });

  it("clears previous support when the submitted query changes", async () => {
    mockedApi.post.mockResolvedValue({
      data: { posts: [], has_more: false, support },
    });
    const { rerender } = render(<SearchPage />);
    expect(await screen.findByRole("region", { name: support.headline })).toBeInTheDocument();

    mockQuery = "gardening";
    mockedApi.post.mockResolvedValue({
      data: { posts: [], has_more: false, support: null },
    });
    rerender(<SearchPage />);

    expect(await screen.findByText("No posts found.")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: support.headline })).not.toBeInTheDocument();
  });

  it("renders search input with query param", async () => {
    mockedApi.post.mockResolvedValue({ data: { posts: [], has_more: false, support: null, users: [] } });
    render(<SearchPage />);

    await waitFor(() => {
      const input = screen.getByPlaceholderText("Search posts and users...");
      expect(input).toHaveValue("test");
    });
  });

  it("shows results heading with query", async () => {
    mockedApi.post.mockResolvedValue({ data: { posts: [], has_more: false, support: null, users: [] } });
    render(<SearchPage />);

    await waitFor(() => {
      expect(screen.getByText(/Results for/)).toBeInTheDocument();
    });
  });

  it("shows posts and users tabs", async () => {
    mockedApi.post.mockResolvedValue({ data: { posts: [], has_more: false, support: null, users: [] } });
    render(<SearchPage />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Posts/ })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Users/ })).toBeInTheDocument();
    });
  });

  it("displays post search results", async () => {
    const posts = [makePost(1, "Test post about coding"), makePost(2, "Another test result")];
    mockedApi.post.mockImplementation((url: string) => {
      if (url.includes("/search/posts")) return Promise.resolve({ data: { posts, has_more: false, support: null } });
      return Promise.resolve({ data: { users: [], has_more: false } });
    });

    render(<SearchPage />);

    await waitFor(() => {
      expect(screen.getByText("Test post about coding")).toBeInTheDocument();
      expect(screen.getByText("Another test result")).toBeInTheDocument();
    });
  });

  it("displays user search results", async () => {
    const users = [
      { username: "testuser1", bio: "A test user", profile_picture_url: null },
      { username: "testuser2", bio: null, profile_picture_url: null },
    ];
    mockedApi.post.mockImplementation((url: string) => {
      if (url.includes("/search/users")) return Promise.resolve({ data: { users, has_more: false } });
      return Promise.resolve({ data: { posts: [], has_more: false, support: null } });
    });

    render(<SearchPage />);

    await waitFor(() => {
      expect(screen.getByRole("button", { name: /Users/ })).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole("button", { name: /Users/ }));

    await waitFor(() => {
      expect(screen.getByText("@testuser1")).toBeInTheDocument();
      expect(screen.getByText("A test user")).toBeInTheDocument();
      expect(screen.getByText("@testuser2")).toBeInTheDocument();
    });
  });

  it("shows no posts found message", async () => {
    mockedApi.post.mockResolvedValue({ data: { posts: [], has_more: false, support: null, users: [] } });
    render(<SearchPage />);

    await waitFor(() => {
      expect(screen.getByText("No posts found.")).toBeInTheDocument();
    });
  });

  it("shows no users found message", async () => {
    mockedApi.post.mockResolvedValue({ data: { posts: [], has_more: false, support: null, users: [] } });
    render(<SearchPage />);

    fireEvent.click(screen.getByRole("button", { name: /Users/ }));

    expect(await screen.findByText("No users found.")).toBeInTheDocument();
  });

  it("post results link to post detail page", async () => {
    const posts = [makePost(42, "Linked post")];
    mockedApi.post.mockImplementation((url: string) => {
      if (url.includes("/search/posts")) return Promise.resolve({ data: { posts, has_more: false, support: null } });
      return Promise.resolve({ data: { users: [], has_more: false } });
    });

    render(<SearchPage />);

    await waitFor(() => {
      const link = screen.getByText("Linked post").closest("a");
      expect(link).toHaveAttribute("href", "/post/42");
    });
  });

  it("user results link to profile page", async () => {
    const users = [{ username: "linkeduser", bio: null, profile_picture_url: null }];
    mockedApi.post.mockImplementation((url: string) => {
      if (url.includes("/search/users")) return Promise.resolve({ data: { users, has_more: false } });
      return Promise.resolve({ data: { posts: [], has_more: false, support: null } });
    });

    render(<SearchPage />);
    fireEvent.click(await screen.findByRole("button", { name: /Users/ }));

    await waitFor(() => {
      const link = screen.getByText("@linkeduser").closest("a");
      expect(link).toHaveAttribute("href", "/profile/linkeduser");
    });
  });

  it("shows load more button when has_more is true", async () => {
    mockedApi.post.mockImplementation((url: string) => {
      if (url.includes("/search/posts")) return Promise.resolve({ data: { posts: [makePost(1, "Result")], has_more: true, support: null } });
      return Promise.resolve({ data: { users: [], has_more: false } });
    });

    render(<SearchPage />);

    await waitFor(() => {
      expect(screen.getByAltText("Load more")).toBeInTheDocument();
    });
  });

  it("does not search on empty query", async () => {
    mockQuery = "";
    render(<SearchPage />);
    expect(mockedApi.post).not.toHaveBeenCalled();
  });

  it("has back to feed link", async () => {
    mockedApi.post.mockResolvedValue({ data: { posts: [], has_more: false, support: null, users: [] } });
    render(<SearchPage />);

    const backLink = screen.getByText(/Back to feed/);
    expect(backLink.closest("a")).toHaveAttribute("href", "/");
  });

  it("shows engagement stats on post results via PostCard interactions", async () => {
    const posts = [makePost(1, "Engaged post")];
    mockedApi.post.mockImplementation((url: string) => {
      if (url.includes("/search/posts")) return Promise.resolve({ data: { posts, has_more: false, support: null } });
      return Promise.resolve({ data: { users: [], has_more: false } });
    });

    render(<SearchPage />);

    await waitFor(() => {
      expect(screen.getByText("Engaged post")).toBeInTheDocument();
      // PostCard shows interactions when "more" is clicked
      expect(screen.getAllByRole('button', { name: 'more' })[0]).toBeInTheDocument();
    });

    openMore();
    // PostActions now visible with counts
    expect(screen.getByTitle("Like")).toBeInTheDocument();
  });

  it("switching tabs shows correct content", async () => {
    const posts = [makePost(1, "Post result")];
    const users = [{ username: "user_result", bio: "A user", profile_picture_url: null }];
    mockedApi.post.mockImplementation((url: string) => {
      if (url.includes("/search/posts")) return Promise.resolve({ data: { posts, has_more: false, support: null } });
      if (url.includes("/search/users")) return Promise.resolve({ data: { users, has_more: false } });
      return Promise.resolve({ data: {} });
    });

    render(<SearchPage />);

    // Posts tab active by default
    await waitFor(() => {
      expect(screen.getByText("Post result")).toBeInTheDocument();
    });

    // Switch to Users
    fireEvent.click(screen.getByRole("button", { name: /Users/ }));
    await waitFor(() => {
      expect(screen.getByText("@user_result")).toBeInTheDocument();
    });

    // Switch back to Posts
    fireEvent.click(screen.getByRole("button", { name: /Posts/ }));
    await waitFor(() => {
      expect(screen.getByText("Post result")).toBeInTheDocument();
    });
  });

  it("clicking load more for posts appends results", async () => {
    const page1 = [makePost(1, "First result")];
    const page2 = [makePost(2, "Second result")];
    let callCount = 0;
    mockedApi.post.mockImplementation((url: string) => {
      if (url.includes("/search/posts")) {
        callCount++;
        if (callCount <= 1) return Promise.resolve({ data: { posts: page1, has_more: true, support: null } });
        return Promise.resolve({ data: { posts: page2, has_more: false, support: null } });
      }
      return Promise.resolve({ data: { users: [], has_more: false } });
    });

    render(<SearchPage />);

    await waitFor(() => {
      expect(screen.getByText("First result")).toBeInTheDocument();
    });

    fireEvent.click(screen.getByAltText("Load more"));

    await waitFor(() => {
      expect(screen.getByText("First result")).toBeInTheDocument();
      expect(screen.getByText("Second result")).toBeInTheDocument();
    });
  });

  it("switches to users tab and displays user results", async () => {
    const userResults = [{ username: "user1", bio: "Bio", profile_picture_url: null }];
    mockedApi.post.mockImplementation((url: string) => {
      if (url.includes("/search/users")) {
        return Promise.resolve({ data: { users: userResults, has_more: false } });
      }
      return Promise.resolve({ data: { posts: [], has_more: false, support: null } });
    });

    await act(async () => { render(<SearchPage />); });

    // Wait for initial posts tab to load, then switch to Users
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Users/ }));
    });

    await waitFor(() => {
      expect(mockedApi.post).toHaveBeenCalledWith(
        expect.stringContaining("/search/users"),
        expect.any(Object)
      );
    });
  });

  it("retries a failed first posts request without logging the error", async () => {
    mockedApi.post
      .mockRejectedValueOnce(new Error("Network error for q=test"))
      .mockResolvedValueOnce({ data: { posts: [], has_more: false, support: null } });
    render(<SearchPage />);

    expect(await screen.findByRole("alert")).toHaveTextContent("Search didn't load.");
    expect(screen.queryByText("No posts found.")).toBeNull();
    expect(console.error).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByText("No posts found.")).toBeInTheDocument();
    expect(mockedApi.post).toHaveBeenCalledTimes(2);
    expect(mockedApi.post).toHaveBeenNthCalledWith(
      2, "/posts/search/posts", expect.objectContaining({ q: "test", offset: 0 }),
    );
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("retries posts from the Users tab before allowing any user results", async () => {
    mockedApi.post
      .mockRejectedValueOnce(new Error("Network error"))
      .mockResolvedValueOnce({
        data: { posts: [], support: { ...support, results_withheld: true } },
      });
    render(<SearchPage />);
    fireEvent.click(screen.getByRole("button", { name: /Users/ }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Search didn't load.");
    expect(mockedApi.post).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(await screen.findByRole("region", { name: support.headline })).toBeInTheDocument();
    expect(mockedApi.post.mock.calls.map(([url]) => url)).toEqual([
      "/posts/search/posts", "/posts/search/posts",
    ]);
  });

  it("shows a users error instead of an empty state and retries only users", async () => {
    mockedApi.post
      .mockResolvedValueOnce({ data: { posts: [], support: null } })
      .mockRejectedValueOnce(new Error("Network error"))
      .mockResolvedValueOnce({ data: { users: [{ username: "listener" }] } });
    render(<SearchPage />);
    fireEvent.click(screen.getByRole("button", { name: /Users/ }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Search didn't load.");
    expect(screen.queryByText("No users found.")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("@listener")).toBeInTheDocument();
    expect(mockedApi.post.mock.calls.map(([url]) => url)).toEqual([
      "/posts/search/posts", "/posts/search/users", "/posts/search/users",
    ]);
  });

  it("shows searching indicator", async () => {
    mockedApi.post.mockReturnValue(new Promise(() => {})); // Never resolves
    render(<SearchPage />);

    expect(screen.getByText("Searching...")).toBeInTheDocument();
  });

  it("user bio truncation works for long bios", async () => {
    const users = [{ username: "longbio", bio: "B".repeat(200), profile_picture_url: null }];
    mockedApi.post.mockImplementation((url: string) => {
      if (url.includes("/search/users")) return Promise.resolve({ data: { users, has_more: false } });
      return Promise.resolve({ data: { posts: [], has_more: false, support: null } });
    });

    render(<SearchPage />);
    fireEvent.click(await screen.findByRole("button", { name: /Users/ }));

    await waitFor(() => {
      const bioText = screen.getByText(/B{10,}/);
      expect(bioText.textContent!.length).toBeLessThanOrEqual(101);
    });
  });

  it("renders long post text in PostCard", async () => {
    const longText = "A".repeat(300);
    const posts = [makePost(1, longText)];
    mockedApi.post.mockImplementation((url: string) => {
      if (url.includes("/search/posts")) return Promise.resolve({ data: { posts, has_more: false, support: null } });
      return Promise.resolve({ data: { users: [], has_more: false } });
    });

    render(<SearchPage />);

    await waitFor(() => {
      // PostCard renders the full text
      const textEl = screen.getByText(/A{10,}/);
      expect(textEl).toBeInTheDocument();
    });
  });

  describe("mixed: only searches that would show support stay out of the address (2026-12-29)", () => {
    const ordinary = { data: { posts: [], has_more: false, support: null } };
    const supported = { data: { posts: [], has_more: false, support } };
    const SUPPORT_WORDS = "i want to hurt myself";

    const searchFor = async (words: string) => {
      const input = screen.getByPlaceholderText("Search posts and users...");
      await userEvent.clear(input);
      await userEvent.type(input, `${words}{enter}`);
    };

    // The browser commits a navigation: the address changes, the page redraws.
    const go = (rerender: (ui: React.ReactElement) => void, q: string | null) => {
      mockQuery = q;
      window.history.pushState({}, "", q ? `/search?q=${encodeURIComponent(q)}` : "/search");
      rerender(<SearchPage />);
    };

    const patternReady = () => waitFor(() =>
      expect(mockedApi.get).toHaveBeenCalledWith("/posts/search/support-pattern"));

    const held = () => {
      const waiting: Array<{ q: string; send: (value: unknown) => void }> = [];
      mockedApi.post.mockImplementation((_url: string, body) =>
        new Promise((send) => { waiting.push({ q: (body as { q: string }).q, send }); }));
      return waiting;
    };

    beforeEach(() => {
      mockQuery = null;
      window.history.pushState({}, "", "/search");
    });

    it("puts an ordinary search in the address at once, then searches from it", async () => {
      mockedApi.post.mockResolvedValue(ordinary);
      const { rerender } = render(<SearchPage />);
      await patternReady();
      await searchFor("climbing gyms");

      expect(mockRouter.push).toHaveBeenCalledWith("/search?q=climbing%20gyms");
      expect(mockedApi.post).not.toHaveBeenCalled(); // nothing sent before the address
      go(rerender, "climbing gyms");
      expect(await screen.findByText("No posts found.")).toBeInTheDocument();
      expect(mockedApi.post).toHaveBeenCalledWith(
        "/posts/search/posts", expect.objectContaining({ q: "climbing gyms" }));
      expect(mockRouter.replace).not.toHaveBeenCalled();
    });

    it("keeps a search that would show support out of the address", async () => {
      mockedApi.post.mockResolvedValue(supported);
      render(<SearchPage />);
      await patternReady();
      await searchFor(SUPPORT_WORDS);

      await screen.findByRole("region", { name: support.headline });
      expect(mockRouter.push).not.toHaveBeenCalled();
      expect(mockRouter.replace).not.toHaveBeenCalled();
      expect(mockedApi.post).toHaveBeenCalledWith(
        "/posts/search/posts", expect.objectContaining({ q: SUPPORT_WORDS }));
    });

    it("moves to a bare /search for a support search typed over an ordinary one", async () => {
      mockQuery = "climbing gyms";
      window.history.pushState({}, "", "/search?q=climbing%20gyms");
      mockedApi.post.mockImplementation((_url: string, body) =>
        Promise.resolve((body as { q: string }).q === SUPPORT_WORDS ? supported : ordinary));
      const { rerender } = render(<SearchPage />);
      await screen.findByText("No posts found.");
      await patternReady();
      mockedApi.post.mockClear();
      await searchFor(SUPPORT_WORDS);

      expect(mockRouter.push).toHaveBeenCalledWith("/search");
      expect(mockedApi.post).not.toHaveBeenCalled(); // nothing sent before the move
      go(rerender, null);
      expect(await screen.findByRole("region", { name: support.headline })).toBeInTheDocument();
      expect(screen.getByPlaceholderText("Search posts and users...")).toHaveValue(SUPPORT_WORDS);
      expect(mockRouter.replace).not.toHaveBeenCalled();
    });

    it("keeps every search out while the pattern hasn't loaded", async () => {
      mockedApi.get.mockImplementation(() => new Promise(() => {}));
      mockedApi.post.mockResolvedValue(ordinary);
      render(<SearchPage />);
      await searchFor("climbing gyms");

      await screen.findByText("No posts found.");
      expect(mockRouter.push).not.toHaveBeenCalled();
    });

    it("keeps every search out when the pattern failed to load", async () => {
      mockedApi.get.mockRejectedValue(new Error("offline"));
      mockedApi.post.mockResolvedValue(ordinary);
      render(<SearchPage />);
      await patternReady();
      await searchFor("climbing gyms");

      await screen.findByText("No posts found.");
      expect(mockRouter.push).not.toHaveBeenCalled();
    });

    it("searches the address's own words again in place", async () => {
      mockQuery = "climbing gyms";
      window.history.pushState({}, "", "/search?q=climbing%20gyms");
      mockedApi.post.mockResolvedValue(ordinary);
      render(<SearchPage />);
      await screen.findByText("No posts found.");
      await searchFor("climbing gyms");

      await waitFor(() => expect(mockedApi.post).toHaveBeenCalledTimes(2));
      expect(mockRouter.push).not.toHaveBeenCalled();
    });

    it("takes support words out of a shared link at once, and still shows support", async () => {
      mockQuery = SUPPORT_WORDS;
      window.history.pushState({}, "", `/search?q=${encodeURIComponent(SUPPORT_WORDS)}`);
      mockedApi.post.mockResolvedValue(supported);
      const { rerender } = render(<SearchPage />);

      await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/search"));
      go(rerender, null);
      expect(await screen.findByRole("region", { name: support.headline })).toBeInTheDocument();
      expect(screen.getByPlaceholderText("Search posts and users...")).toHaveValue(SUPPORT_WORDS);
    });

    it("takes the words out when the server shows support the pattern missed", async () => {
      servePattern("(?!)"); // matches nothing
      mockQuery = "something the pattern missed";
      window.history.pushState({}, "", "/search?q=something%20the%20pattern%20missed");
      mockedApi.post.mockResolvedValue(supported);
      const { rerender } = render(<SearchPage />);

      await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/search"));
      go(rerender, null);
      expect(await screen.findByRole("region", { name: support.headline })).toBeInTheDocument();
    });

    it("takes the words out when the answer leaves out the support field", async () => {
      mockQuery = "climbing gyms";
      window.history.pushState({}, "", "/search?q=climbing%20gyms");
      mockedApi.post.mockResolvedValue({ data: { posts: [], has_more: false } });
      render(<SearchPage />);

      await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/search"));
    });

    it("leaves the address alone if the reader moved before the answer came", async () => {
      servePattern("(?!)");
      mockQuery = "first words";
      window.history.pushState({}, "", "/search?q=first%20words");
      const waiting = held();
      const { rerender } = render(<SearchPage />);
      await waitFor(() => expect(waiting).toHaveLength(1));

      go(rerender, "other words"); // Back, or a link
      await act(async () => { waiting[0].send(supported); });
      expect(mockRouter.replace).not.toHaveBeenCalled();
    });

    it("shows only the newest search when in-place answers come back out of order", async () => {
      const waiting = held();
      render(<SearchPage />);
      await patternReady();
      await searchFor("i want to die");
      await searchFor(SUPPORT_WORDS);
      await waitFor(() => expect(waiting).toHaveLength(2));

      await act(async () => { waiting[1].send(supported); });
      await act(async () => {
        waiting[0].send({ data: { posts: [makePost(9, "Stale result")], has_more: false, support } });
      });
      expect(screen.queryByText("Stale result")).toBeNull();
      expect(screen.getByRole("heading", { name: /Results for/ })).toHaveTextContent(SUPPORT_WORDS);
    });

    it("lets a link or Back take over from a search shown in place", async () => {
      mockedApi.post.mockResolvedValue(supported);
      const { rerender } = render(<SearchPage />);
      await patternReady();
      await searchFor(SUPPORT_WORDS);
      await screen.findByRole("region", { name: support.headline });

      mockedApi.post.mockResolvedValue(ordinary);
      go(rerender, "from a link");
      expect(await screen.findByRole("heading", { name: /Results for/ })).toHaveTextContent("from a link");
      expect(screen.queryByRole("region", { name: support.headline })).toBeNull();
      expect(screen.getByPlaceholderText("Search posts and users...")).toHaveValue("from a link");
    });

    it("drops an unsent draft when the address changes", async () => {
      mockQuery = "climbing gyms";
      window.history.pushState({}, "", "/search?q=climbing%20gyms");
      mockedApi.post.mockResolvedValue(ordinary);
      const { rerender } = render(<SearchPage />);
      await screen.findByText("No posts found.");
      const input = screen.getByPlaceholderText("Search posts and users...");
      await userEvent.clear(input);
      await userEvent.type(input, "something private");

      go(rerender, "bouldering");
      expect(screen.getByPlaceholderText("Search posts and users...")).toHaveValue("bouldering");
    });

    it("keeps the newest first request when React runs it twice", async () => {
      const waiting = held();
      render(<React.StrictMode><SearchPage /></React.StrictMode>);
      await patternReady();
      await searchFor(SUPPORT_WORDS);
      await waitFor(() => expect(waiting.length).toBeGreaterThanOrEqual(2));
      const [older, newer] = waiting.slice(-2);

      await act(async () => { newer.send(supported); });
      await act(async () => {
        older.send({ data: { posts: [makePost(9, "Stale result")], has_more: false, support: null } });
      });
      expect(screen.getByRole("region", { name: support.headline })).toBeInTheDocument();
      expect(screen.queryByText("Stale result")).toBeNull();
    });

    const openLink = (q: string) => {
      mockQuery = q;
      window.history.pushState({}, "", `/search?q=${encodeURIComponent(q)}`);
    };

    it("an older address answer can't undo a newer ordinary search on its way", async () => {
      servePattern("(?!)");
      openLink("first words");
      const waiting = held();
      render(<SearchPage />);
      await waitFor(() => expect(waiting).toHaveLength(1));
      await patternReady();
      await searchFor("climbing gyms"); // unanswered address: replaced, not kept for Back
      expect(mockRouter.replace).toHaveBeenCalledTimes(1);
      expect(mockRouter.replace).toHaveBeenCalledWith("/search?q=climbing%20gyms"); // not committed yet

      await act(async () => { waiting[0].send(supported); });
      expect(mockRouter.replace).toHaveBeenCalledTimes(1); // the old answer changes nothing
    });

    it("an older address answer can't come back over a newer private search", async () => {
      openLink("first words");
      mockedApi.get.mockImplementation(() => new Promise(() => {})); // pattern never arrives
      const waiting = held();
      render(<SearchPage />);
      await waitFor(() => expect(waiting).toHaveLength(1));
      // Kept out: a bare /search, which replaces the unconfirmed address so it
      // doesn't stay behind in history.
      await searchFor(SUPPORT_WORDS);
      expect(mockRouter.replace).toHaveBeenCalledTimes(1);
      expect(mockRouter.replace).toHaveBeenCalledWith("/search");
      expect(mockRouter.push).not.toHaveBeenCalled();

      await act(async () => { waiting[0].send(supported); });
      expect(mockRouter.replace).toHaveBeenCalledTimes(1);
    });

    it("searching the address's own words again keeps the safety net", async () => {
      servePattern("(?!)");
      openLink("words the pattern missed");
      mockedApi.post.mockRejectedValueOnce(new Error("offline"));
      render(<SearchPage />);
      await screen.findByRole("alert");
      await patternReady();
      mockedApi.post.mockResolvedValue(supported);
      await searchFor("words the pattern missed");

      await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/search"));
      expect(mockRouter.push).not.toHaveBeenCalled();
    });

    it("keeps what already came when the words leave the address", async () => {
      openLink(SUPPORT_WORDS);
      servePattern("(?!)"); // the server's answer takes them out
      mockedApi.post.mockResolvedValue({
        data: { posts: [makePost(5, "A helpful post")], has_more: false, support },
      });
      const { rerender } = render(<SearchPage />);
      await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/search"));
      mockedApi.post.mockRejectedValue(new Error("offline"));
      go(rerender, null);

      expect(await screen.findByText("A helpful post")).toBeInTheDocument();
      expect(screen.getByRole("region", { name: support.headline })).toBeInTheDocument();
      expect(mockedApi.post).toHaveBeenCalledTimes(1); // not fetched again
    });

    it("an answer from before Back to the same address changes nothing (A, B, A)", async () => {
      servePattern("(?!)");
      openLink("first words");
      const waiting = held();
      const { rerender } = render(<SearchPage />);
      await waitFor(() => expect(waiting).toHaveLength(1));
      go(rerender, "other words");
      go(rerender, "first words");
      await waitFor(() => expect(waiting.filter((w) => w.q === "first words")).toHaveLength(2));

      await act(async () => { waiting[0].send(supported); });
      expect(mockRouter.replace).not.toHaveBeenCalled();
    });

    it("a failed first page takes unconfirmed words out, keeping the error and its retry", async () => {
      servePattern("(?!)");
      openLink("words the pattern missed");
      mockedApi.post.mockRejectedValue(new Error("offline"));
      const { rerender } = render(<SearchPage />);
      await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/search"));
      go(rerender, null);

      expect(await screen.findByRole("alert")).toBeInTheDocument();
      expect(mockedApi.post).toHaveBeenCalledTimes(1); // not sent again by itself
      mockedApi.post.mockResolvedValue(supported);
      await userEvent.click(screen.getByRole("button", { name: /try again/i }));
      expect(await screen.findByRole("region", { name: support.headline })).toBeInTheDocument();
    });

    it("an answer with no real support decision takes the words out", async () => {
      servePattern("(?!)");
      openLink("words the pattern missed");
      mockedApi.post.mockResolvedValue({ data: { posts: [], has_more: false, support: {} } });
      render(<SearchPage />);
      await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/search"));
    });

    it("searching away from a confirmed ordinary address keeps it for Back", async () => {
      openLink("climbing gyms");
      mockedApi.post.mockResolvedValue({ data: { posts: [], has_more: false, support: null } });
      render(<SearchPage />);
      await patternReady();
      await screen.findByText(/no posts found/i);
      await searchFor(SUPPORT_WORDS);
      expect(mockRouter.push).toHaveBeenCalledWith("/search");
      expect(mockRouter.replace).not.toHaveBeenCalled();
    });

    it("a search sent while a move is on its way is ignored until it arrives", async () => {
      mockedApi.post.mockImplementation((_url: string, body) => Promise.resolve(
        (body as { q: string }).q === SUPPORT_WORDS
          ? supported : { data: { posts: [], has_more: false, support: null } }));
      const { rerender } = render(<SearchPage />);
      await patternReady();
      await searchFor("climbing gyms");
      expect(mockRouter.push).toHaveBeenCalledTimes(1); // on its way
      await searchFor(SUPPORT_WORDS);
      expect(mockRouter.push).toHaveBeenCalledTimes(1);
      expect(mockedApi.post).not.toHaveBeenCalledWith("/posts/search/posts", expect.objectContaining({ q: SUPPORT_WORDS }));

      go(rerender, "climbing gyms"); // arrived
      await searchFor(SUPPORT_WORDS);
      expect(mockRouter.push).toHaveBeenLastCalledWith("/search");
    });

    it("a search sent during a slow move stays ignored until it arrives", async () => {
      mockedApi.post.mockResolvedValue({ data: { posts: [], has_more: false, support: null } });
      const { rerender } = render(<SearchPage />);
      await patternReady();
      await searchFor("climbing gyms"); // slow: not arrived
      await act(() => new Promise((done) => setTimeout(done, 3100)));
      await searchFor(SUPPORT_WORDS);
      expect(screen.queryByRole("region", { name: support.headline })).not.toBeInTheDocument();
      go(rerender, "climbing gyms");
      expect(screen.getByPlaceholderText("Search posts and users...")).toHaveValue("climbing gyms");
    }, 10000);

    it("searching away before the server answers replaces the address", async () => {
      openLink("climbing gyms");
      held(); // the server hasn't answered
      render(<SearchPage />);
      await patternReady();
      await searchFor("weather");
      expect(mockRouter.replace).toHaveBeenCalledWith("/search?q=weather");
      expect(mockRouter.push).not.toHaveBeenCalled();
    });

    it("a late pattern match doesn't take out words the server called ordinary", async () => {
      openLink("climbing gyms");
      let sendPattern: (value: unknown) => void = () => {};
      mockedApi.get.mockImplementation(() => new Promise((send) => { sendPattern = send; }));
      mockedApi.post.mockResolvedValue({ data: { posts: [], has_more: false, support: null } });
      render(<SearchPage />);
      await screen.findByText(/no posts found/i);
      await act(async () => { sendPattern({ data: { pattern: "climbing", flags: "i" } }); });
      expect(mockRouter.replace).not.toHaveBeenCalled();
    });

    const backOrForward = () => act(async () => { window.dispatchEvent(new PopStateEvent("popstate")); });
    const brokenPosts = { data: { posts: [null], has_more: false, support } };

    it("Back during a move ends the lock, even back to the same address", async () => {
      mockedApi.post.mockResolvedValue(supported);
      render(<SearchPage />);
      await patternReady();
      await searchFor("climbing gyms"); // on its way
      await backOrForward(); // interrupted, back to this same bare entry
      await searchFor(SUPPORT_WORDS);
      expect(await screen.findByRole("region", { name: support.headline })).toBeInTheDocument();
    });

    it("Back during a move to a bare page shows nothing carried for that move", async () => {
      openLink("climbing gyms");
      mockedApi.post.mockResolvedValue({ data: { posts: [], has_more: false, support: null } });
      const { rerender } = render(<SearchPage />);
      await screen.findByText(/no posts found/i);
      await patternReady();
      await searchFor(SUPPORT_WORDS); // held out: a bare /search on its way
      expect(mockRouter.push).toHaveBeenCalledWith("/search");
      await backOrForward();
      go(rerender, null); // an older bare entry, not the one the move was making

      expect(screen.getByPlaceholderText("Search posts and users...")).toHaveValue("");
      expect(screen.queryByRole("region", { name: support.headline })).not.toBeInTheDocument();
    });

    it("keeps the support panel for a typed search whose posts can't be read", async () => {
      render(<SearchPage />);
      await patternReady();
      mockedApi.post.mockResolvedValue(brokenPosts);
      await searchFor(SUPPORT_WORDS);
      expect(await screen.findByRole("region", { name: support.headline })).toBeInTheDocument();
      expect(screen.getByRole("alert")).toBeInTheDocument();
    });

    it("keeps the support panel when a link's posts can't be read, and takes the words out", async () => {
      servePattern("(?!)");
      openLink("words the pattern missed");
      mockedApi.post.mockResolvedValue(brokenPosts);
      const { rerender } = render(<SearchPage />);
      await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/search"));
      go(rerender, null);
      expect(await screen.findByRole("region", { name: support.headline })).toBeInTheDocument();
      expect(screen.getByRole("alert")).toBeInTheDocument();
      expect(mockedApi.post).toHaveBeenCalledTimes(1);
    });

    it.each([
      ["support", () => supported],
      ["no decision", () => ({ data: { posts: [], has_more: false } })],
    ])("Back to an entry with the same words re-arms its checks (%s)", async (_name, answer) => {
      servePattern("(?!)");
      openLink("first words");
      const waiting = held();
      render(<SearchPage />);
      await patternReady();
      await waitFor(() => expect(waiting).toHaveLength(1));
      await searchFor("weather"); // on its way; then Back to another "first words" entry
      await backOrForward();
      await waitFor(() => expect(waiting).toHaveLength(2)); // a fresh session searches again
      mockRouter.replace.mockClear();

      await act(async () => { waiting[1].send(answer()); });
      await waitFor(() => expect(mockRouter.replace).toHaveBeenCalledWith("/search"));
    });

    it("opens an ordinary shared link as it is", async () => {
      mockQuery = "from a link";
      window.history.pushState({}, "", "/search?q=from%20a%20link");
      mockedApi.post.mockResolvedValue(ordinary);
      render(<SearchPage />);

      await screen.findByText("No posts found.");
      await patternReady();
      expect(mockRouter.replace).not.toHaveBeenCalled();
      expect(mockRouter.push).not.toHaveBeenCalled();
    });
  });
});
