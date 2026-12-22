import React from "react";
import { act, render, screen, fireEvent, within } from "@testing-library/react";
import ForumPost from "@/app/agora/[id]/ForumPost";
import type { ReactionAction } from "@/app/agora/constants";
import { DEFAULT_AVATAR } from "@/lib/config";
import type { Post } from "@/types/post";
import { fullText } from "../../../../test-utils/fullText";
import { moreAction, openMore, pickPlainSave } from "../../../../test-utils/postToolbar";

jest.mock("next/link", () => {
  const Link = ({ children, href }: { children: React.ReactNode; href: string }) =>
    React.createElement("a", { href }, children);
  return Link;
});

let mockReadingView = false;

jest.mock("@/hooks/useReadingSettings", () => ({
  ...jest.requireActual("@/hooks/useReadingSettings"),
  useReadingSettings: () => ({ readingView: mockReadingView }),
}));

beforeEach(() => {
  mockReadingView = false;
});

const makePost = (overrides: Partial<Post> = {}): Post => ({
  id: 42,
  text: "Original post content",
  username: "alice",
  likes: 5,
  laughs: 3,
  reposts: 2,
  shares: 1,
  saves: 7,
  unix_timestamp: 1700000000,
  ...overrides,
});

type Flags = {
  index?: number;
  isOP?: boolean;
  canInteract?: boolean;
  isReplying?: boolean;
  replyText?: string;
  parentUsername?: string;
};

const setup = (post: Post = makePost(), flags: Flags = {}) => {
  const handlers = {
    onReact: jest.fn(),
    onToggleReply: jest.fn(),
    onReplyTextChange: jest.fn(),
    onReplyExtrasChange: jest.fn(),
    onSubmitReply: jest.fn(),
    onCancelReply: jest.fn(),
    onQuote: jest.fn(),
    onSlop: jest.fn(),
  };
  const utils = render(
    <ForumPost
      post={post}
      index={flags.index ?? 0}
      isOP={flags.isOP ?? false}
      canInteract={flags.canInteract ?? true}
      isReplying={flags.isReplying ?? false}
      replyText={flags.replyText ?? ""}
      parentUsername={flags.parentUsername}
      {...handlers}
    />,
  );
  return { ...handlers, ...utils };
};

const proxied = (url: string) => `/api/image-proxy?url=${encodeURIComponent(url)}`;

describe("ForumPost header and author", () => {
  it("shows the text, author link, permalink and posting time", () => {
    setup(makePost(), { index: 2 });
    expect(screen.getByTestId("forum-post-42")).toBeInTheDocument();
    expect(screen.getByText("Original post content")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "alice" })).toHaveAttribute("href", "/profile/alice");
    expect(screen.getByRole("link", { name: "permalink" })).toHaveAttribute("href", "/post/42");
    expect(document.querySelector("time")).toHaveAttribute(
      "dateTime",
      new Date(1700000000 * 1000).toISOString(),
    );
  });

  test.each([
    ["the default avatar when the author has none", null, proxied(DEFAULT_AVATAR)],
    ["the author's remote picture through the proxy", "https://cdn.example.com/a.png", proxied("https://cdn.example.com/a.png")],
    ["a local picture as is", "/uploads/a.png", "/uploads/a.png"],
  ])("uses %s", (_name, profile_picture_url, src) => {
    const { container } = setup(makePost({ profile_picture_url }));
    expect(container.querySelector("img")).toHaveAttribute("src", src);
  });

  it("leaves the badge off the thread's first post, which is the op's by definition", () => {
    setup(makePost(), { isOP: true, index: 0 });

    const opening = within(screen.getByTestId("forum-post-42"));

    expect(opening.queryByText(/^op$/i)).not.toBeInTheDocument();
  });

  it("shows the op badge on a reply when isOP is true", () => {
    setup(
      makePost({
        id: 43,
        parent_post_id: 42,
        text: "A reply from the original poster",
      }),
      { isOP: true, index: 1 },
    );

    const reply = within(screen.getByTestId("forum-post-43"));

    expect(reply.getByText("OP")).toBeVisible();
    expect(reply.getByText("OP")).toHaveClass("keep-case");
  });

  it("hides the op badge on another author's reply", () => {
    setup(
      makePost({
        id: 44,
        parent_post_id: 42,
        username: "bob",
        text: "Another author's reply",
      }),
      { isOP: false, index: 2 },
    );

    const reply = within(screen.getByTestId("forum-post-44"));

    expect(reply.queryByText(/^op$/i)).not.toBeInTheDocument();
  });
});

describe("ForumPost quote", () => {
  it("shows a warned quote's warning, never its words", () => {
    setup(makePost({
      quoted_post: {
        id: 7,
        username: "bob",
        text: "Hidden words",
        content_warning: "spiders",
        ai_label: "author" as const,
      },
    }));

    expect(screen.getByText(
      fullText("[AI-generated] content warning: spiders"),
    )).toBeInTheDocument();

    expect(screen.queryByText(/Hidden words/)).not.toBeInTheDocument();
    expect(screen.getByTestId("forum-post-42")).not.toHaveTextContent("Hidden words");
  });
});

describe("ForumPost reactions", () => {
  test.each<[ReactionAction, Partial<Post>, string]>([
    ["like", { likes: 11 }, "11"],
    ["laugh", { laughs: 12 }, "12"],
    ["repost", { reposts: 13 }, "13"],
  ])("the %s button under more shows its count and reports the reaction", (action, counts, shown) => {
    const { onReact } = setup(makePost(counts));
    openMore();
    const btn = screen.getByTestId(`react-${action}-42`);
    expect(btn).toHaveTextContent(shown);
    expect(btn).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(btn);
    expect(onReact).toHaveBeenCalledTimes(1);
    expect(onReact).toHaveBeenCalledWith(42, action);
  });

  it("the save button shows its count and saves through the picker", async () => {
    const { onReact } = setup(makePost({ saves: 14 }));
    const btn = screen.getByTestId("react-save-42");
    expect(btn).toHaveTextContent("14");
    expect(btn).toHaveAccessibleName("save");

    fireEvent.click(btn);
    await act(async () => { pickPlainSave(); });
    expect(onReact).toHaveBeenCalledTimes(1);
    expect(onReact).toHaveBeenCalledWith(42, "save");
  });

  test.each<[ReactionAction, Partial<Post>]>([
    ["like", { liked_by_me: true }],
    ["laugh", { laughed_by_me: true }],
    ["repost", { reposted_by_me: true }],
    ["save", { saved_by_me: true }],
  ])("only the %s button is marked when it is the viewer's reaction", (action, flags) => {
    setup(makePost(flags));
    expect(screen.getByTestId("react-save-42")).toHaveAttribute(
      "data-selected",
      String(action === "save"),
    );
    openMore();
    for (const other of ["like", "laugh", "repost"]) {
      expect(screen.getByTestId(`react-${other}-42`))
        .toHaveAttribute("aria-pressed", String(other === action));
    }
  });

  it("shows no laugh count when the post has none", () => {
    setup(makePost({ laughs: undefined as unknown as number }));
    openMore();
    expect(screen.getByTestId("react-laugh-42")).toHaveTextContent(/^laugh$/);
  });
});

describe("ForumPost actions", () => {
  test.each([
    ["reply-btn-42", "onToggleReply"],
    ["quote-btn-42", "onQuote"],
    ["slop-btn-42", "onSlop"],
  ] as const)("%s calls %s with the post id", (testId, handler) => {
    const handlers = setup();
    if (testId !== "reply-btn-42") openMore();
    fireEvent.click(screen.getByTestId(testId));
    expect(handlers[handler]).toHaveBeenCalledTimes(1);
    expect(handlers[handler]).toHaveBeenCalledWith(42);
  });

  it("links to a call about the post from more", () => {
    setup();
    openMore();
    expect(screen.getByRole("link", { name: "make a call" })).toHaveAttribute("href", "/calls?post=42");
  });

  it("offers reading together between make a call and slop", () => {
    setup();
    openMore();
    const call = screen.getByRole("link", { name: "make a call" });
    const read = screen.getByRole("button", { name: "read with a few people" });
    expect(call.nextElementSibling).toBe(read);
    expect(read.nextElementSibling).toBe(screen.getByTestId("slop-btn-42"));
  });

  it("disables slop for logged-out viewers, keeps quote, and sends reply to log in", () => {
    const { onSlop, onQuote, onToggleReply } = setup(makePost(), { canInteract: false });
    openMore();
    const slop = screen.getByTestId("slop-btn-42");
    expect(slop).toBeDisabled();
    fireEvent.click(slop);
    expect(onSlop).not.toHaveBeenCalled();

    fireEvent.click(moreAction("quote"));
    expect(onQuote).toHaveBeenCalledWith(42);

    // jsdom does not implement the navigation to /login.
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
    try {
      fireEvent.click(screen.getByTestId("reply-btn-42"));
      expect(onToggleReply).not.toHaveBeenCalled();
    } finally {
      consoleError.mockRestore();
    }
  });

  it("enables slop for logged-in viewers", () => {
    setup(makePost(), { canInteract: true });
    openMore();
    expect(screen.getByTestId("slop-btn-42")).toBeEnabled();
  });
});

describe("ForumPost reply box", () => {
  test.each([
    [true, true, true],
    [true, false, false],
    [false, true, false],
    [false, false, false],
  ])("isReplying=%s canInteract=%s -> box shown: %s", (isReplying, canInteract, shown) => {
    setup(makePost(), { isReplying, canInteract });
    expect(!!screen.queryByTestId("reply-box-42")).toBe(shown);
  });

  it("shows the draft and reports typing", () => {
    const { onReplyTextChange } = setup(makePost(), { isReplying: true, replyText: "draft so far" });
    const input = screen.getByTestId("reply-input-42");
    expect(input).toHaveValue("draft so far");
    fireEvent.change(input, { target: { value: "draft so far!" } });
    expect(onReplyTextChange).toHaveBeenCalledWith(42, "draft so far!");
  });

  test.each([
    ["post reply", "onSubmitReply", "onCancelReply"],
    ["cancel", "onCancelReply", "onSubmitReply"],
  ] as const)("'%s' calls %s only", (name, called, notCalled) => {
    const handlers = setup(makePost(), { isReplying: true, replyText: "hello" });
    fireEvent.click(screen.getByRole("button", { name }));
    expect(handlers[called]).toHaveBeenCalledTimes(1);
    expect(handlers[called]).toHaveBeenCalledWith(42);
    expect(handlers[notCalled]).not.toHaveBeenCalled();
  });
});

describe("ForumPost media", () => {
  const bodyImages = (container: HTMLElement) =>
    Array.from(container.querySelectorAll("img")).slice(1).map((img) => img.getAttribute("src"));

  it("renders no media for a text-only post", () => {
    const { container } = setup();
    expect(bodyImages(container)).toEqual([]);
    expect(container.querySelector("video, audio")).toBeNull();
    expect(screen.queryByTestId("image-gallery")).not.toBeInTheDocument();
  });

  test.each<[string, Partial<Post>]>([
    ["only image_url", { image_url: "https://img.example.com/one.png" }],
    ["image_url plus a one-item image_urls", { image_url: "https://img.example.com/one.png", image_urls: ["https://img.example.com/one.png"] }],
  ])("renders a single image for %s", (_name, media) => {
    const { container } = setup(makePost(media));
    expect(bodyImages(container)).toEqual(["https://img.example.com/one.png"]);
    expect(container.querySelector("video, audio")).toBeNull();
    expect(screen.queryByTestId("image-gallery")).not.toBeInTheDocument();
  });

  it("renders a gallery instead of the single image when there are several", () => {
    const image_urls = ["https://img.example.com/1.png", "https://img.example.com/2.png", "https://img.example.com/3.png"];
    const { container } = setup(makePost({ image_url: image_urls[0], image_urls }));
    expect(screen.getByTestId("image-gallery")).toBeInTheDocument();
    for (let i = 0; i < image_urls.length; i++) {
      expect(screen.getByTestId(`gallery-image-${i}`)).toBeInTheDocument();
    }
    expect(bodyImages(container)).toHaveLength(image_urls.length);
  });

  test.each([
    ["video", { video_url: "https://cdn.example.com/clip.mp4" }, "https://cdn.example.com/clip.mp4"],
    ["audio", { audio_url: "https://cdn.example.com/track.mp3" }, "https://cdn.example.com/track.mp3"],
  ])("renders a %s player with controls", (tag, media, src) => {
    const { container } = setup(makePost(media));
    const player = container.querySelector(tag);
    expect(player).toHaveAttribute("src", src);
    expect(player).toHaveAttribute("controls");
    expect(container.querySelector(tag === "video" ? "audio" : "video")).toBeNull();
  });

  it("renders the quoted post with its author", () => {
    setup(makePost({ quoted_post: { id: 7, username: "bob", text: "the earlier take" } }));
    expect(screen.getByText(fullText("quoting @bob"))).toBeInTheDocument();
    expect(screen.getByText("the earlier take")).toBeInTheDocument();
  });
});

describe("ForumPost — safety labels", () => {
  it("covers a post with a content warning, media included, until the reader asks", () => {
    setup(makePost({
      content_warning: "spiders",
      image_url: "https://img.test/x.jpg",
    }));

    expect(screen.getByRole("note")).toHaveTextContent("content warning: spiders");
    expect(screen.queryByText("Original post content")).not.toBeInTheDocument();
    expect(document.querySelector('img[src="https://img.test/x.jpg"]')).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Show post" }));

    expect(screen.getByText("Original post content")).toBeInTheDocument();
    expect(document.querySelector('img[src="https://img.test/x.jpg"]')).toBeInTheDocument();
  });

  it("labels a post made with AI", () => {
    setup(makePost({ ai_label: "author" }));
    expect(screen.getByText(/AI-generated/)).toBeInTheDocument();
  });

  it("shows the post's community note", () => {
    setup(makePost({ community_note: { id: 3, text: "Missing context here.", source_url: null } }));
    expect(screen.getByText(/Missing context here\./)).toBeInTheDocument();
  });
});

describe("ForumPost reply extras", () => {
  const reply = makePost({
    id: 51,
    parent_post_id: 50,
    username: "Jo",
    text: "One Sunday a month.",
    reply_intent: "pushing_back",
    reply_source: {
      kind: "link",
      url: "https://library.example.org/SundayHours",
      domain: "library.example.org",
    },
  });

  function setupReply(post: Post = reply, isReplying = false) {
    return setup(post, {
      index: 1,
      parentUsername: "RiverBend",
      canInteract: true,
      isReplying,
    });
  }

  it("renders intent in the author header and source beneath the text", () => {
    setupReply();

    expect(screen.getByText("pushing back").closest("header"))
      .toContainElement(screen.getByRole("link", { name: "Jo" }));

    const source = screen.getByRole("link", {
      name: /library\.example\.org/,
    });

    expect(source).toHaveAttribute(
      "href",
      "https://library.example.org/SundayHours",
    );

    expect(source).toHaveAttribute("target", "_blank");
    expect(source).toHaveAttribute("rel", "noopener noreferrer nofollow ugc");

    expect(screen.getByText(reply.text).compareDocumentPosition(source)
      & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("renders a quoted passage with original casing and attribution", () => {
    setupReply({
      ...reply,
      reply_source: { kind: "quote", text: "Sunday Staffing" },
    });

    expect(screen.getByText("“Sunday Staffing”")).toHaveClass("keep-case");
    expect(screen.getByText("RiverBend")).toHaveClass("keep-case");
    expect(screen.getByText(/from the post/)).toBeInTheDocument();
  });

  it("hides intent and links in reading view", () => {
    mockReadingView = true;
    setupReply();

    expect(screen.getByText(reply.text)).toBeInTheDocument();
    expect(screen.queryByText("pushing back")).toBeNull();
    expect(screen.queryByRole("link", {
      name: /library\.example\.org/,
    })).toBeNull();
  });

  it("hides source quotes in reading view", () => {
    mockReadingView = true;

    setupReply({
      ...reply,
      reply_source: { kind: "quote", text: "Sunday Staffing" },
    });

    expect(screen.queryByText(/Sunday Staffing/)).toBeNull();
    expect(screen.queryByText(/from the post/)).toBeNull();
  });

  it("keeps links behind the content warning", () => {
    setupReply({ ...reply, content_warning: "sensitive" });

    expect(screen.getByRole("note"))
      .toHaveTextContent("content warning: sensitive");
    expect(screen.queryByText(reply.text)).toBeNull();

    expect(screen.queryByRole("link", {
      name: /library\.example\.org/,
    })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Show post" }));

    expect(screen.getByText(reply.text)).toBeInTheDocument();
    expect(screen.getByRole("link", {
      name: /library\.example\.org/,
    })).toHaveAttribute("href", "https://library.example.org/SundayHours");
  });

  it("keeps quotes covered and does not expose warned text in the picker", () => {
    setupReply({
      ...reply,
      content_warning: "sensitive",
      reply_source: { kind: "quote", text: "Private Passage" },
    }, true);

    expect(screen.queryByText(/Private Passage/)).toBeNull();

    fireEvent.click(screen.getByRole("button", {
      name: "link, quote or tag",
    }));

    fireEvent.click(screen.getByRole("button", { name: "quote post" }));

    expect(screen.queryByRole("textbox", {
      name: "select a passage from the post",
    })).toBeNull();

    expect(screen.getByRole("textbox", {
      name: "paste a passage from the post",
    })).toBeInTheDocument();

    expect(screen.queryByText(reply.text)).toBeNull();
    expect(screen.queryByText(/Private Passage/)).toBeNull();
  });

  it("does not add source or intent content to plain replies", () => {
    setupReply({
      ...reply,
      reply_intent: null,
      reply_source: null,
    });

    expect(screen.getByText(reply.text)).toBeInTheDocument();
    expect(screen.queryByText("pushing back")).toBeNull();
    expect(screen.queryByText(/from the post/)).toBeNull();

    expect(screen.queryByRole("link", {
      name: /library\.example\.org/,
    })).toBeNull();
  });
});
