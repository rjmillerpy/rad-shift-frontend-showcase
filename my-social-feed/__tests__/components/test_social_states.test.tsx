import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import FeedState from "@/components/social/FeedState";
import PostCover from "@/components/social/PostCover";
import ReplyThread from "@/components/ReplyThread";
import type { Post } from "@/types/post";
import { fullText } from "../../test-utils/fullText";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn() },
}));

describe("Social feedback", () => {
  it("announces loading and empty states politely", () => {
    const { rerender } = render(<FeedState state="loading" title="Loading posts..." />);
    expect(screen.getByRole("status")).toHaveAttribute("data-state", "loading");
    expect(screen.getByRole("status")).toHaveTextContent("Loading posts...");
    rerender(<FeedState state="empty" title="No posts yet." />);
    expect(screen.getByRole("status")).toHaveTextContent("No posts yet.");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("announces an error and offers a working retry", () => {
    const retry = jest.fn();
    render(<FeedState state="error" title="Couldn’t load posts." onRetry={retry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn’t load posts.");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalledTimes(1);
  });

  it("does not mount covered content before disclosure", () => {
    render(
      <PostCover warning="spoilers">
        <p>The ending</p>
      </PostCover>,
    );
    expect(screen.getByRole("note")).toHaveTextContent("content warning: spoilers");
    expect(screen.queryByText("The ending")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show post" }));
    expect(screen.getByText("The ending")).toBeInTheDocument();
  });

  it("caps indentation and preserves the parent context in deep replies", () => {
    const repliesByPost: Record<number, Post[]> = {};
    const openReplies: Record<number, boolean> = {};

    for (let id = 1; id <= 12; id += 1) {
      openReplies[id] = true;
      repliesByPost[id] = [{
        id: id + 1,
        username: `reader${id}`,
        text: `Reply number ${id}`,
        unix_timestamp: 1700000000,
        likes: 0,
        laughs: 0,
        shares: 0,
        reposts: 0,
        saves: 0,
      }];
    }

    const { container } = render(
      <ReplyThread
        parentId={1}
        token={null}
        openReplies={openReplies}
        repliesByPost={repliesByPost}
        onToggleReplies={jest.fn()}
        onFetchReplies={jest.fn()}
        onToggleLike={jest.fn()}
        onRepost={jest.fn()}
        onShare={jest.fn()}
        onToggleSave={jest.fn()}
        onToggleLaugh={jest.fn()}
        onMarkSlop={jest.fn()}
        onReport={jest.fn()}
        onQuote={jest.fn()}
      />,
    );

    expect(screen.getByText("Reply number 12")).toBeInTheDocument();
    expect(screen.getByText(fullText("in reply to @reader11"))).toBeInTheDocument();
    expect(container.querySelectorAll('[data-level="deep"]').length).toBeGreaterThan(5);
    expect(screen.getAllByRole("article")).toHaveLength(12);
  });
});
