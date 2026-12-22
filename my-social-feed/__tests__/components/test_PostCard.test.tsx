import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PostCard from "@/components/PostCard";
import type { Post } from "@/types/post";
import { fullText } from "../../test-utils/fullText";
import { openMore } from "../../test-utils/postToolbar";

jest.mock("next/dynamic", () => () =>
  jest.requireActual("@/components/ImageGallery").default,
);

jest.mock("next/link", () => {
  return function Link(props: React.AnchorHTMLAttributes<HTMLAnchorElement>) {
    return <a {...props} />;
  };
});

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

const makePost = (overrides: Partial<Post> = {}): Post => ({
  id: 1,
  text: "Hello world",
  username: "alice",
  likes: 5,
  reposts: 2,
  shares: 1,
  saves: 0,
  laughs: 0,
  unix_timestamp: 1700000000,
  ...overrides,
});

const defaultProps = {
  index: 0,
  token: "test-token",
  onToggleLike: jest.fn(),
  onRepost: jest.fn(),
  onShare: jest.fn(),
  onToggleSave: jest.fn().mockResolvedValue(true),
  onToggleLaugh: jest.fn(),
  onMarkSlop: jest.fn(),
  onReport: jest.fn(),
  onQuote: jest.fn(),
  onFollowToggle: jest.fn(),
  onToggleReplies: jest.fn(),
  onFetchReplies: jest.fn(),
  openReplies: {},
  repliesByPost: {},
};

function show(post: Partial<Post> = {}, props: Partial<React.ComponentProps<typeof PostCard>> = {}) {
  return render(<PostCard post={makePost(post)} {...defaultProps} {...props} />);
}

const openActions = () => openMore();

describe("PostCard", () => {
  beforeEach(() => { jest.clearAllMocks(); });

  it("renders the post text, username and timestamp", () => {
    show();
    expect(screen.getByText("Hello world")).toBeInTheDocument();
    expect(screen.getByText("alice")).toBeInTheDocument();
    expect(screen.getByText(new Date(1700000000 * 1000).toLocaleString())).toBeInTheDocument();
  });

  it("renders the profile picture with the shared polygon class", () => {
    show({ profile_picture_url: "http://img.com/pic.jpg" });
    expect(screen.getByAltText("Profile")).toHaveClass("rs-avatar");
    expect(screen.getByAltText("Profile")).toHaveAttribute("data-avatar", "hex");
  });

  it("uses the default avatar through the image proxy", () => {
    show();
    expect(screen.getByAltText("Profile").getAttribute("src")).toContain("image-proxy");
  });

  it("renders image media with reserved dimensions", () => {
    show({ image_url: "http://img.com/pic.jpg" });
    const image = screen.getByAltText("Post");
    expect(image).toBeInTheDocument();
    expect(image).toHaveAttribute("width");
    expect(image).toHaveAttribute("height");
  });

  it("offers proxied recorded image sizes", () => {
    const url = "http://img.com/pic.jpg";
    const variants = { [url]: { "480": "http://img.com/pic-480.webp", "2000": url } };
    show({ image_url: url, image_variants: variants });
    const image = screen.getByAltText("Post");
    const srcSet = image.getAttribute("srcset") ?? "";
    expect(srcSet.split(", ").map((candidate) => candidate.split(" ")[1]))
      .toEqual(["480w", "2000w"]);
    expect(srcSet).toContain("/api/image-proxy?url=");
    expect(image).toHaveAttribute("sizes");
  });

  it("omits srcset before the media pipeline runs", () => {
    show({ image_url: "http://img.com/pic.jpg" });
    expect(screen.getByAltText("Post")).not.toHaveAttribute("srcset");
  });

  it("renders video media", () => {
    show({ video_url: "http://vid.com/video.mp4" });
    expect(document.querySelector("video")).toBeInTheDocument();
  });

  it("renders audio media", () => {
    show({ audio_url: "http://audio.com/song.mp3" });
    expect(document.querySelector("audio")).toBeInTheDocument();
  });

  it("plays a shared widget unless the post is covered", () => {
    const widget = { id: 9, title: "Tidepool", icon_emoji: null, width: 400, height: 300 };
    const { unmount } = show({ widget });
    expect(screen.getByRole("button", { name: "Play Tidepool" })).toBeInTheDocument();
    unmount();
    show({ widget, content_warning: "flashing" });
    expect(screen.queryByRole("button", { name: "Play Tidepool" })).not.toBeInTheDocument();
  });

  it("renders the quoted post", () => {
    show({ quoted_post: { id: 2, username: "bob", text: "Original post text" } });
    expect(screen.getByText(fullText("Quoting @bob"))).toBeInTheDocument();
    expect(screen.getByText(/Original post text/)).toBeInTheDocument();
  });

  it("truncates long quoted post text", () => {
    show({ quoted_post: { id: 2, username: "bob", text: "A".repeat(200) } });
    expect(screen.getByText(/A{10,}/).textContent?.length).toBeLessThan(200);
  });

  it("offers Follow for other users when signed in", () => {
    show({ is_me: false, is_followed_by_me: false });
    expect(screen.getByTitle("Follow")).toBeInTheDocument();
  });

  it("offers Unfollow when already followed", () => {
    show({ is_me: false, is_followed_by_me: true });
    expect(screen.getByTitle("Unfollow")).toBeInTheDocument();
  });

  it("omits follow controls on own posts", () => {
    show({ is_me: true });
    expect(screen.queryByTitle("Follow")).not.toBeInTheDocument();
    expect(screen.queryByTitle("Unfollow")).not.toBeInTheDocument();
  });

  it("omits follow controls without a token", () => {
    show({ is_me: false }, { token: null });
    expect(screen.queryByTitle("Follow")).not.toBeInTheDocument();
  });

  it("passes the author and current follow state", () => {
    show({ is_me: false, is_followed_by_me: false });
    fireEvent.click(screen.getByTitle("Follow"));
    expect(defaultProps.onFollowToggle).toHaveBeenCalledWith("alice", false);
  });

  it("renders reposters", () => {
    show({ reposted_by: ["bob", "charlie"] });
    expect(screen.getByText(fullText("Reposted by bob, charlie"))).toBeInTheDocument();
  });

  it("renders metadata only after the toggle is used", () => {
    show({ post_metadata: { tags: ["tag1", "tag2"], tagged_users: ["bob"], location: "New York" } });
    expect(screen.queryByText("Tags:")).not.toBeInTheDocument();
    openActions();
    fireEvent.click(screen.getByTitle("Toggle metadata"));
    expect(screen.getByText("Tags:")).toBeInTheDocument();
  });

  it("keeps the secondary actions under more, which opens and closes", () => {
    show();
    expect(screen.queryByTitle("Like")).not.toBeInTheDocument();
    openActions();
    expect(screen.getByTitle("Like")).toBeInTheDocument();
    expect(screen.getByTitle("Repost")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "more" })).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(screen.getByRole("button", { name: "more" }));
    expect(screen.queryByTitle("Like")).not.toBeInTheDocument();
  });

  it("renders open replies", () => {
    show({}, { openReplies: { 1: true }, repliesByPost: { 1: [] } });
    expect(screen.getByText("No replies yet.")).toBeInTheDocument();
  });

  it("links the username to the profile", () => {
    show();
    expect(screen.getByRole("link", { name: "alice" })).toHaveAttribute("href", "/profile/alice");
  });

  it("links the words to the post and uses CSS hover feedback", async () => {
    const user = userEvent.setup();
    show();
    const text = screen.getByText("Hello world");
    const link = text.closest("a")!;
    expect(link).toHaveAttribute("href", "/post/1");
    await user.hover(link);
    expect(link).toHaveClass("rs-words-link");
    expect(text).toHaveClass("rs-words");
    expect(text.style.background).toBe("");
    await user.unhover(link);
    expect(text.style.background).toBe("");
  });

  it("keeps the quoted content on hover and unhover", async () => {
    const user = userEvent.setup();
    show({ quoted_post: { id: 2, username: "bob", text: "Original post text" } });
    const link = screen.getByText(fullText(/Quoting @bob/)).closest("a")!;
    await user.hover(link);
    await user.unhover(link);
    expect(screen.getByText(/Original post text/)).toBeInTheDocument();
  });

  it("links a quote without propagating its click", () => {
    const parent = jest.fn();
    render(
      <div onClick={parent}>
        <PostCard
          post={makePost({ quoted_post: { id: 2, username: "bob", text: "Original" } })}
          {...defaultProps}
        />
      </div>,
    );
    const link = screen.getByText(fullText(/Quoting @bob/)).closest("a")!;
    fireEvent.click(link);
    expect(link).toHaveAttribute("href", "/post/2");
    expect(parent).not.toHaveBeenCalled();
  });

  it.each([
    ["Like", "onToggleLike"],
    ["Laugh", "onToggleLaugh"],
    ["Repost", "onRepost"],
    ["Show replies", "onToggleReplies"],
  ] as const)("calls the handler for %s", (title, handler) => {
    show();
    openActions();
    fireEvent.click(screen.getByTitle(title));
    expect(defaultProps[handler]).toHaveBeenCalledWith(1);
  });

  it("renders a gallery for multiple images", () => {
    show({
      image_url: "http://img.com/1.jpg",
      image_urls: ["http://img.com/1.jpg", "http://img.com/2.jpg", "http://img.com/3.jpg"],
    });
    expect(screen.getByTestId("image-gallery")).toBeInTheDocument();
  });

  it.each(["http://img.com/1.jpg", undefined])("renders single-image posts (%s)", (url) => {
    show({
      image_url: "http://img.com/1.jpg",
      image_urls: url ? [url] : undefined,
    });
    expect(screen.getByAltText("Post")).toBeInTheDocument();
    expect(screen.queryByTestId("image-gallery")).not.toBeInTheDocument();
  });

  const source = {
    platform: "reddit",
    name: "r/python",
    url: "https://reddit.com/r/python",
    label: "Reddit · r/python",
  };

  it("renders a source badge without a link card", () => {
    show({ post_metadata: { source } });
    expect(screen.getByText(source.label)).toBeInTheDocument();
  });

  it("suppresses a redundant source badge when a link card is present", () => {
    show({
      post_metadata: {
        source,
        link_card: {
          url: "https://reddit.com/r/python/comments/1",
          title: "A great post",
          hostname: "reddit.com",
        },
      },
    });
    expect(screen.queryByText(source.label)).not.toBeInTheDocument();
    expect(screen.getByText("r/python")).toBeInTheDocument();
  });

  it("retains link-card attribution and destination", () => {
    show({
      post_metadata: {
        source: {
          platform: "web",
          name: "Ycomb News",
          url: "https://news.ycombinator.com",
          label: "Ycomb News",
        },
        link_card: {
          url: "https://news.ycombinator.com/item?id=1",
          title: "A great submission",
          hostname: "news.ycombinator.com",
          image: null,
        },
      },
    });
    expect(screen.getByText("A great submission")).toBeInTheDocument();
    expect(screen.getByText("Y")).toBeInTheDocument();
    expect(screen.getByText(/Open on Hacker News/)).toBeInTheDocument();
  });

  it("keeps the body inside a link card without duplication", () => {
    const text = "A clean summary body that should appear inside the card.";
    show({
      text,
      post_metadata: {
        source,
        link_card: {
          url: "https://reddit.com/r/python/comments/1",
          title: text,
          hostname: "reddit.com",
        },
      },
    });
    const matches = screen.queryAllByText(text);
    expect(matches.length).toBeLessThanOrEqual(2);
    expect(matches[matches.length - 1].closest('a[href*="reddit.com/r/python/comments/1"]'))
      .not.toBeNull();
  });

  it("leaves regular post words inside their detail link", () => {
    show({ text: "Regular user post" });
    expect(screen.getByText("Regular user post").closest('a[href^="/post/"]')).not.toBeNull();
  });

  it("omits source attribution on ordinary posts", () => {
    show({ post_metadata: { tags: ["hello"] } });
    expect(screen.getByText("Hello world")).toBeInTheDocument();
    expect(screen.queryByText(/Reddit ·/)).not.toBeInTheDocument();
  });

  it("covers words and images until the reader asks", () => {
    show({ content_warning: "spoilers", image_url: "http://img.com/pic.jpg" });
    expect(screen.getByText(fullText("content warning: spoilers"))).toBeInTheDocument();
    expect(screen.queryByText("Hello world")).not.toBeInTheDocument();
    expect(screen.queryByAltText("Post")).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("Show post"));
    expect(screen.getByText("Hello world")).toBeInTheDocument();
    expect(screen.getByAltText("Post")).toBeInTheDocument();
    expect(screen.queryByText(fullText("content warning: spoilers"))).not.toBeInTheDocument();
  });

  const note = { id: 3, text: "The photo is from 2019.", source_url: null };

  it("shows helpful community context", () => {
    show({ community_note: note });
    expect(screen.getByRole("complementary", { name: "Readers added context" }))
      .toHaveTextContent(note.text);
  });

  it("covers the community note with the post", () => {
    show({ community_note: note, content_warning: "spoilers" });
    expect(screen.queryByText(note.text)).not.toBeInTheDocument();
  });

  it.each([
    ["a signed-in reader", "tok", false, true],
    ["the author", "tok", true, false],
    ["a visitor", null, false, false],
  ] as const)("offers context to %s as appropriate", (_who, token, isMe, offered) => {
    show({ is_me: isMe }, { token });
    expect(Boolean(screen.queryByRole("button", { name: "Add context" }))).toBe(offered);
  });

  it("keeps the AI label visible over a warning", () => {
    show({ ai_label: "author", content_warning: "spoilers" });
    expect(screen.getByText(/AI-generated/)).toBeInTheDocument();
  });

  it("labels automated accounts even without an AI label", () => {
    show({ automated: true, ai_label: null });

    expect(screen.getByText("Automated")).toBeVisible();
    expect(screen.getByTitle("Automated account: posts are made by a program"))
      .toBeInTheDocument();
    expect(screen.queryByText(/AI-generated/)).not.toBeInTheDocument();
  });

  it("shows both labels above a content warning", () => {
    show({ automated: true, ai_label: "author", content_warning: "spoilers" });

    expect(screen.getByText("Automated")).toBeVisible();
    expect(screen.getByText(/AI-generated/)).toBeVisible();
    expect(screen.queryByText("Hello world")).not.toBeInTheDocument();
  });

  it.each([false, undefined])("omits the automated label for %s", (automated) => {
    show({ automated, ai_label: "author" });

    expect(screen.queryByText("Automated")).not.toBeInTheDocument();
    expect(screen.getByText(/AI-generated/)).toBeInTheDocument();
  });
});
