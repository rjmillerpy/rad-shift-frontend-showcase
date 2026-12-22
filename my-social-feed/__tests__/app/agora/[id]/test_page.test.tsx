import React from "react";
import { render, screen, fireEvent, waitFor, act, within } from "@testing-library/react";
import api from "@/lib/api";
import { fullText } from "../../../../test-utils/fullText";
import type { Post } from "@/types/post";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn(), patch: jest.fn(), interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } }, defaults: { baseURL: "", headers: { common: {} } } } }));
const mockedApi = api as jest.Mocked<typeof api>;

const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
  useParams: () => ({ id: "42" }),
}));
jest.mock("next/link", () => ({ children, href, ...props }: any) => React.createElement("a", { href, ...props }, children));

let mockDropReplyExtras = false;

jest.mock("@/lib/postUtils", () => {
  const actual = jest.requireActual("@/lib/postUtils");

  function omitExtras(post: Post) {
    return {
      ...post,
      reply_intent: undefined,
      reply_source: undefined,
    };
  }

  return {
    ...actual,
    normalizePost: (...args: unknown[]) => {
      const post = actual.normalizePost(...args);
      return mockDropReplyExtras && post ? omitExtras(post) : post;
    },
    normalizePosts: (...args: unknown[]) => {
      const posts = actual.normalizePosts(...args);
      return mockDropReplyExtras ? posts.map(omitExtras) : posts;
    },
  };
});

import AgoraThreadPage from "@/app/agora/[id]/page";
import { openMore, openMoreWhenReady } from "../../../../test-utils/postToolbar";

const makePost = (overrides: any = {}) => ({
  id: 42, text: "Original post content", username: "alice",
  likes: 5, reposts: 2, shares: 1, saves: 0, laughs: 3,
  unix_timestamp: 1700000000, post_metadata: {},
  profile_picture_url: null, image_url: null, video_url: null, audio_url: null,
  replies_count: 2, quotes_count: 0, slop_count: 0,
  liked_by_me: false, reposted_by_me: false, saved_by_me: false, laughed_by_me: false,
  quoted_post: null,
  ...overrides,
});

const makeReply = (id: number, text: string, overrides: any = {}) => ({
  ...makePost({ id, text, username: `user${id}` }),
  ...overrides,
});

const defaultMock = (url: string) => {
  if (url.includes("/replies")) return Promise.resolve({ data: { replies: [] } });
  if (url.includes("/profile")) return Promise.resolve({ data: { profile_picture_url: null } });
  return Promise.resolve({ data: { post: makePost() } });
};

beforeEach(() => {
  jest.clearAllMocks();
  mockDropReplyExtras = false;
  localStorage.clear();
  jest.spyOn(console, "error").mockImplementation(() => {});
  mockedApi.get.mockImplementation(defaultMock);
});

afterEach(() => {
  mockDropReplyExtras = false;
  jest.restoreAllMocks();
});

describe("AgoraThreadPage", () => {
  describe("Rendering", () => {
    it("shows loading state", () => {
      mockedApi.get.mockReturnValue(new Promise(() => {}));
      render(<AgoraThreadPage />);
      expect(screen.getByText("loading thread...")).toBeInTheDocument();
    });

    it("shows thread not found on error", async () => {
      mockedApi.get.mockRejectedValue(new Error("404"));
      await act(async () => { render(<AgoraThreadPage />); });
      await waitFor(() => expect(screen.getByText("thread not found.")).toBeInTheDocument());
    });

    it("renders original post", async () => {
      mockedApi.get.mockImplementation((url: string) => {
        if (url.includes("/replies")) return Promise.resolve({ data: { replies: [] } });
        if (url.includes("/profile")) return Promise.resolve({ data: { profile_picture_url: null } });
        return Promise.resolve({ data: { post: makePost() } });
      });

      await act(async () => { render(<AgoraThreadPage />); });
      await waitFor(() => {
        expect(screen.getByTestId("forum-post-42")).toBeInTheDocument();
      });
      expect(screen.getByTestId("forum-post-42")).toHaveTextContent("Original post content");
    });

    it("shows the op badge on the original poster's replies", async () => {
      const replies = [makeReply(10, "From the op", { username: "alice" }), makeReply(11, "From someone else")];
      mockedApi.get.mockImplementation((url: string) => {
        if (url.includes("/replies")) return Promise.resolve({ data: { replies } });
        return Promise.resolve({ data: { post: makePost() } });
      });

      await act(async () => { render(<AgoraThreadPage />); });
      await waitFor(() => {
        expect(within(screen.getByTestId("forum-post-10")).getByText(/^op$/i)).toBeInTheDocument();
      });
      expect(within(screen.getByTestId("forum-post-11")).queryByText(/^op$/i)).not.toBeInTheDocument();
    });

    it("renders replies", async () => {
      const replies = [makeReply(10, "First reply"), makeReply(11, "Second reply")];
      mockedApi.get.mockImplementation((url: string) => {
        if (url.includes("/replies")) return Promise.resolve({ data: { replies } });
        return Promise.resolve({ data: { post: makePost() } });
      });

      await act(async () => { render(<AgoraThreadPage />); });
      await waitFor(() => {
        expect(screen.getByText("First reply")).toBeInTheDocument();
        expect(screen.getByText("Second reply")).toBeInTheDocument();
        expect(screen.getByText("2 replies")).toBeInTheDocument();
      });
    });

    it("shows the original post first, then its replies in order", async () => {
      const replies = [makeReply(10, "Reply text"), makeReply(11, "Later reply")];
      mockedApi.get.mockImplementation((url: string) => {
        if (url.includes("/replies")) return Promise.resolve({ data: { replies } });
        return Promise.resolve({ data: { post: makePost() } });
      });

      await act(async () => { render(<AgoraThreadPage />); });
      await waitFor(() => expect(screen.getByTestId("forum-post-11")).toBeInTheDocument());
      expect(screen.getAllByTestId(/^forum-post-\d+$/).map((el) => el.dataset.testid))
        .toEqual(["forum-post-42", "forum-post-10", "forum-post-11"]);
    });

    it("shows breadcrumb navigation", async () => {
      mockedApi.get.mockImplementation((url: string) => {
        if (url.includes("/replies")) return Promise.resolve({ data: { replies: [] } });
        return Promise.resolve({ data: { post: makePost() } });
      });

      await act(async () => { render(<AgoraThreadPage />); });
      await waitFor(() => {
        expect(screen.getByRole("link", { name: "agora forum" })).toHaveAttribute("href", "/agora");
        const backLink = screen.getByText(/back to forum/);
        expect(backLink.closest("a")).toHaveAttribute("href", "/agora");
      });
    });

    it("shows media in post", async () => {
      mockedApi.get.mockImplementation((url: string) => {
        if (url.includes("/replies")) return Promise.resolve({ data: { replies: [] } });
        return Promise.resolve({ data: { post: makePost({ image_url: "https://img.com/pic.jpg", video_url: "https://vid.com/v.mp4" }) } });
      });

      await act(async () => { render(<AgoraThreadPage />); });
      await waitFor(() => {
        expect(document.querySelector("img[src='https://img.com/pic.jpg']")).toBeInTheDocument();
        expect(document.querySelector("video")).toBeInTheDocument();
      });
    });

    it("shows quoted post", async () => {
      mockedApi.get.mockImplementation((url: string) => {
        if (url.includes("/replies")) return Promise.resolve({ data: { replies: [] } });
        return Promise.resolve({ data: { post: makePost({ quoted_post: { id: 5, username: "bob", text: "Original quote" } }) } });
      });

      await act(async () => { render(<AgoraThreadPage />); });
      await waitFor(() => {
        expect(screen.getByText(fullText(/quoting @bob/))).toBeInTheDocument();
        expect(screen.getByText("Original quote")).toBeInTheDocument();
      });
    });
  });

  describe("Reactions", () => {
    beforeEach(() => {
      localStorage.setItem("token", "test-token");
      mockedApi.get.mockImplementation((url: string) => {
        if (url.includes("/replies")) return Promise.resolve({ data: { replies: [] } });
        return Promise.resolve({ data: { post: makePost() } });
      });
    });

    it("shows reaction buttons", async () => {
      await act(async () => { render(<AgoraThreadPage />); });
      await waitFor(() => expect(screen.getByTestId("react-save-42")).toBeInTheDocument());
      openMore();
      await waitFor(() => {
        expect(screen.getByTestId("react-like-42")).toBeInTheDocument();
        expect(screen.getByTestId("react-laugh-42")).toBeInTheDocument();
        expect(screen.getByTestId("react-repost-42")).toBeInTheDocument();
        expect(screen.getByTestId("react-save-42")).toBeInTheDocument();
      });
    });

    it("calls like API", async () => {
      mockedApi.post.mockResolvedValue({ data: { likes: 6, action: "liked" } });
      await act(async () => { render(<AgoraThreadPage />); });
      await openMoreWhenReady();
      const button = screen.getByTestId("react-like-42");

      await act(async () => { fireEvent.click(button); });
      expect(mockedApi.post).toHaveBeenCalledWith(expect.stringContaining("/posts/like/42"));
    });

    it("calls laugh API", async () => {
      mockedApi.post.mockResolvedValue({ data: { laughs: 4, action: "laughed" } });
      await act(async () => { render(<AgoraThreadPage />); });
      await openMoreWhenReady();
      const button = screen.getByTestId("react-laugh-42");

      await act(async () => { fireEvent.click(button); });
      expect(mockedApi.post).toHaveBeenCalledWith(expect.stringContaining("/posts/laugh/42"));
    });
  });

  describe("Reply", () => {
    beforeEach(() => {
      localStorage.setItem("token", "test-token");
      mockedApi.get.mockImplementation((url: string) => {
        if (url.includes("/replies")) return Promise.resolve({ data: { replies: [] } });
        return Promise.resolve({ data: { post: makePost() } });
      });
    });

    it("shows reply box when reply clicked", async () => {
      await act(async () => { render(<AgoraThreadPage />); });
      await waitFor(() => expect(screen.getByTestId("reply-btn-42")).toBeInTheDocument());

      await act(async () => { fireEvent.click(screen.getByTestId("reply-btn-42")); });
      expect(screen.getByTestId("reply-box-42")).toBeInTheDocument();
    });

    it("submits reply via API", async () => {
      mockedApi.post.mockResolvedValue({ data: { id: 99 } });
      await act(async () => { render(<AgoraThreadPage />); });
      await waitFor(() => expect(screen.getByTestId("reply-btn-42")).toBeInTheDocument());

      await act(async () => { fireEvent.click(screen.getByTestId("reply-btn-42")); });
      fireEvent.change(screen.getByTestId("reply-input-42"), { target: { value: "My reply" } });
      await act(async () => { fireEvent.click(screen.getByTestId("reply-submit-42")); });

      expect(mockedApi.post).toHaveBeenCalledWith(
        expect.stringContaining("/posts/add"), expect.any(URLSearchParams)
      );
    });
  });

  describe("Quote", () => {
    it("navigates to post page with quote param", async () => {
      mockedApi.get.mockImplementation((url: string) => {
        if (url.includes("/replies")) return Promise.resolve({ data: { replies: [] } });
        return Promise.resolve({ data: { post: makePost() } });
      });

      await act(async () => { render(<AgoraThreadPage />); });
      await openMoreWhenReady();
      const quote = screen.getByTestId("quote-btn-42");

      await act(async () => { fireEvent.click(quote); });
      expect(mockPush).toHaveBeenCalledWith("/post/42?quote=1");
    });
  });

  describe("Slop", () => {
    it("opens SlopModal and redirects to agora when OP is slopped", async () => {
      localStorage.setItem("token", "test-token");
      mockedApi.get.mockImplementation((url: string) => {
        if (url.includes("/replies")) return Promise.resolve({ data: { replies: [] } });
        return Promise.resolve({ data: { post: makePost() } });
      });
      mockedApi.post.mockResolvedValue({ data: {} });

      await act(async () => { render(<AgoraThreadPage />); });
      await openMoreWhenReady();
      const slop = screen.getByTestId("slop-btn-42");

      // Open the modal.
      await act(async () => { fireEvent.click(slop); });
      // Modal renders "Mark as Slop" heading + Submit button.
      expect(screen.getByText("Mark as Slop")).toBeInTheDocument();

      // Submit with the default reason ("AI").
      await act(async () => { fireEvent.click(screen.getByText("Submit")); });
      await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/agora"));
      expect(mockedApi.post).toHaveBeenCalledWith(
        "/posts/slop/42",
        expect.objectContaining({ reason: "AI" }),
      );
    });
  });

  describe("Regression: reply textarea typing", () => {
    /**
     * BUG: Reply textarea typed backwards. Characters appeared in reverse order.
     * CAUSE: ForumPost was defined as a nested function component inside AgoraThreadPage.
     * Every keystroke changed replyText state, which re-rendered the parent, which
     * recreated the ForumPost function (new reference), which React treated as a new
     * component type, unmounting and remounting the textarea on every keystroke.
     * The cursor reset to position 0 after each character, so typing "New" produced "weN".
     * FIX: Changed ForumPost from a component (<ForumPost />) to a plain render function
     * (renderForumPost()) called inline. Also changed replyText from a single string to
     * a Record<number, string> keyed by post ID.
     */
    it("reply textarea preserves typed text in correct order", async () => {
      localStorage.setItem("token", "test-token");

      await act(async () => { render(<AgoraThreadPage />); });
      await waitFor(() => expect(screen.getByTestId("forum-post-42")).toBeInTheDocument());

      // Open reply box
      await act(async () => { fireEvent.click(screen.getByTestId("reply-btn-42")); });
      expect(screen.getByTestId("reply-input-42")).toBeInTheDocument();

      // Type multiple characters sequentially
      const textarea = screen.getByTestId("reply-input-42") as HTMLTextAreaElement;
      await act(async () => { fireEvent.change(textarea, { target: { value: "H" } }); });
      await act(async () => { fireEvent.change(textarea, { target: { value: "He" } }); });
      await act(async () => { fireEvent.change(textarea, { target: { value: "Hel" } }); });
      await act(async () => { fireEvent.change(textarea, { target: { value: "Hell" } }); });
      await act(async () => { fireEvent.change(textarea, { target: { value: "Hello" } }); });

      // Text should be in correct order, not reversed
      expect((screen.getByTestId("reply-input-42") as HTMLTextAreaElement).value).toBe("Hello");
    });

    it("reply textarea is not unmounted between keystrokes", async () => {
      localStorage.setItem("token", "test-token");

      await act(async () => { render(<AgoraThreadPage />); });
      await waitFor(() => expect(screen.getByTestId("forum-post-42")).toBeInTheDocument());

      await act(async () => { fireEvent.click(screen.getByTestId("reply-btn-42")); });

      const textarea = screen.getByTestId("reply-input-42");

      // Type a character — the same DOM node should still be in the document
      await act(async () => { fireEvent.change(textarea, { target: { value: "A" } }); });

      // The original reference should still be the same element (not remounted)
      expect(textarea).toBe(screen.getByTestId("reply-input-42"));
      expect((textarea as HTMLTextAreaElement).value).toBe("A");
    });

    it("each post has independent reply text", async () => {
      localStorage.setItem("token", "test-token");
      const replies = [makeReply(10, "A reply")];
      mockedApi.get.mockImplementation((url: string) => {
        if (url.includes("/replies")) return Promise.resolve({ data: { replies } });
        if (url.includes("/profile")) return Promise.resolve({ data: { profile_picture_url: null } });
        return Promise.resolve({ data: { post: makePost() } });
      });

      await act(async () => { render(<AgoraThreadPage />); });
      await waitFor(() => expect(screen.getByTestId("forum-post-42")).toBeInTheDocument());

      // Open reply on OP
      await act(async () => { fireEvent.click(screen.getByTestId("reply-btn-42")); });
      await act(async () => {
        fireEvent.change(screen.getByTestId("reply-input-42"), { target: { value: "Reply to OP" } });
      });

      // Open reply on reply post
      await act(async () => { fireEvent.click(screen.getByTestId("reply-btn-10")); });

      // OP reply text should still be preserved
      // (reply-input-42 may be gone since replyingTo changed to 10, but the state is independent)
      expect((screen.getByTestId("reply-input-10") as HTMLTextAreaElement).value).toBe("");
    });
  });

  describe("Reply extras", () => {
    const parent = makePost({
      id: 42,
      username: "RiverBend",
      text: "We need staff every Sunday.",
    });

    const reply = makeReply(41, "Try the East Branch.", {
      parent_post_id: 42,
      username: "Jo",
      reply_intent: "pushing_back",
      reply_source: {
        kind: "link",
        url: "https://library.example.org/East",
        domain: "library.example.org",
      },
    });

    beforeEach(() => {
      localStorage.setItem("token", "test-token");
      mockedApi.post.mockReset();
      mockedApi.post.mockResolvedValue({ data: { id: 99 } });

      mockedApi.get.mockImplementation((url: string) => {
        if (url.includes("/replies")) {
          return Promise.resolve({ data: { replies: [reply] } });
        }

        if (url.includes("/profile")) {
          return Promise.resolve({ data: { profile_picture_url: null } });
        }

        return Promise.resolve({ data: { post: parent } });
      });
    });

    async function setup() {
      await act(async () => { render(<AgoraThreadPage />); });

      await screen.findByTestId("forum-post-42");
      await screen.findByTestId("forum-post-41");
    }

    function openReply(id = 42) {
      fireEvent.click(screen.getByTestId(`reply-btn-${id}`));
      return within(screen.getByTestId(`reply-box-${id}`));
    }

    function writeReply(text = "One Sunday a month.", id = 42) {
      fireEvent.change(screen.getByTestId(`reply-input-${id}`), {
        target: { value: text },
      });
    }

    function button(name: string, id = 42) {
      return within(screen.getByTestId(`reply-box-${id}`))
        .getByRole("button", { name });
    }

    function addLink(id = 42) {
      const composer = within(screen.getByTestId(`reply-box-${id}`));

      fireEvent.click(button("link, quote or tag", id));
      fireEvent.click(button("pushing back", id));
      fireEvent.click(button("add link", id));

      fireEvent.change(composer.getByRole("textbox", {
        name: "source link",
      }), {
        target: { value: "https://library.example.org/SundayHours" },
      });

      fireEvent.click(button("attach", id));
    }

    function repliesRequestCount() {
      return mockedApi.get.mock.calls.filter(([url]) =>
        url.includes("/replies"),
      ).length;
    }

    async function submitAndRefresh(id = 42) {
      const previousCount = repliesRequestCount();

      await act(async () => {
        fireEvent.click(button("post reply", id));
      });

      await waitFor(() => {
        expect(mockedApi.post).toHaveBeenCalledTimes(1);
        expect(repliesRequestCount()).toBeGreaterThan(previousCount);
      });

      await screen.findByTestId("forum-post-42");

      return mockedApi.post.mock.calls[0][1] as URLSearchParams;
    }

    it("sends a link and intent, refreshes the thread, and resets the composer", async () => {
      await setup();

      openReply();
      writeReply();
      addLink();

      const body = await submitAndRefresh();

      expect(mockedApi.post.mock.calls[0][0]).toBe("/posts/add");
      expect(body).toBeInstanceOf(URLSearchParams);
      expect(body.get("parent_post_id")).toBe("42");
      expect(body.get("is_reply")).toBe("true");
      expect(body.get("text")).toBe("One Sunday a month.");
      expect(body.get("reply_intent")).toBe("pushing_back");
      expect(body.get("source_url")).toBe(
        "https://library.example.org/SundayHours",
      );
      expect(body.has("source_quote")).toBe(false);

      await waitFor(() => {
        expect(screen.queryByTestId("reply-box-42")).not.toBeInTheDocument();
      });

      const composer = openReply();

      expect(screen.getByTestId("reply-input-42")).toHaveValue("");

      expect(button("link, quote or tag")).toHaveAttribute(
        "aria-expanded",
        "false",
      );

      fireEvent.click(button("link, quote or tag"));

      expect(button("pushing back")).toHaveAttribute("aria-pressed", "false");
      expect(composer.queryByRole("button", { name: "remove" })).toBeNull();
    });

    it("omits all extras for a plain reply", async () => {
      await setup();

      openReply();
      writeReply();

      const body = await submitAndRefresh();

      expect(body).toBeInstanceOf(URLSearchParams);

      for (const field of ["source_url", "source_quote", "reply_intent"]) {
        expect(body.has(field)).toBe(false);
      }
    });

    it("uses the immediate parent for a quoted nested reply", async () => {
      await setup();

      const composer = openReply(41);
      writeReply("Which branch?", 41);

      fireEvent.click(button("link, quote or tag", 41));
      fireEvent.click(button("asking", 41));
      fireEvent.click(button("quote post", 41));

      expect(composer.getByRole("textbox", {
        name: "select a passage from the post",
      })).toHaveValue(reply.text);

      fireEvent.change(composer.getByRole("textbox", {
        name: "or paste the exact passage",
      }), {
        target: { value: "East Branch" },
      });

      fireEvent.click(button("attach", 41));

      const body = await submitAndRefresh(41);

      expect(body.get("parent_post_id")).toBe("41");
      expect(body.get("reply_intent")).toBe("asking");
      expect(body.get("source_quote")).toBe("East Branch");
      expect(body.has("source_url")).toBe(false);
    });

    it("shows server detail inline while retaining the draft", async () => {
      mockedApi.post.mockRejectedValueOnce({
        response: {
          status: 422,
          data: { detail: "invalid source link" },
        },
      });

      await setup();

      const previousCount = repliesRequestCount();

      openReply();
      writeReply();
      addLink();

      await act(async () => {
        fireEvent.click(button("post reply"));
      });

      expect(await screen.findByRole("alert"))
        .toHaveTextContent("invalid source link");

      expect(screen.getByTestId("reply-input-42"))
        .toHaveValue("One Sunday a month.");

      expect(button("pushing back")).toHaveAttribute("aria-pressed", "true");
      expect(button("remove")).toBeInTheDocument();
      expect(button("post reply")).toBeEnabled();

      expect(repliesRequestCount()).toBe(previousCount);
    });

    it("keeps drafts separate when switching between parents", async () => {
      await setup();

      openReply();
      writeReply("First draft");
      addLink();

      const secondComposer = openReply(41);
      writeReply("Second draft", 41);
      fireEvent.click(button("link, quote or tag", 41));

      expect(button("pushing back", 41)).toHaveAttribute("aria-pressed", "false");
      expect(secondComposer.queryByRole("button", { name: "remove" })).toBeNull();

      fireEvent.click(button("asking", 41));

      openReply(42);

      expect(screen.getByTestId("reply-input-42")).toHaveValue("First draft");

      fireEvent.click(button("link, quote or tag"));

      expect(button("pushing back")).toHaveAttribute("aria-pressed", "true");
      expect(button("remove")).toBeInTheDocument();
    });

    it("clears the current draft and extras on cancel", async () => {
      await setup();

      openReply();
      writeReply();
      addLink();

      fireEvent.click(button("cancel"));

      const composer = openReply();

      expect(screen.getByTestId("reply-input-42")).toHaveValue("");

      fireEvent.click(button("link, quote or tag"));

      expect(button("pushing back")).toHaveAttribute("aria-pressed", "false");
      expect(composer.queryByRole("button", { name: "remove" })).toBeNull();
      expect(mockedApi.post).not.toHaveBeenCalled();
    });

    it("preserves API reply extras even if normalization drops them", async () => {
      mockDropReplyExtras = true;

      await setup();

      const article = within(screen.getByTestId("forum-post-41"));

      expect(article.getByText("pushing back")).toBeInTheDocument();

      expect(article.getByRole("link", { name: /library\.example\.org/ }))
        .toHaveAttribute("href", "https://library.example.org/East");
    });
  });
});
