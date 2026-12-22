import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import SafePost, { type Interactions } from "@/components/feedMode/SafePost";
import type { Post } from "@/types/post";
import { moreAction } from "../../../test-utils/postToolbar";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }));

const interactions = {
  token: "t", onToggleLike: jest.fn(), onRepost: jest.fn(), onToggleSave: jest.fn(), onToggleLaugh: jest.fn(),
  onShare: jest.fn(), onMarkSlop: jest.fn(), onReport: jest.fn(), onFollowToggle: jest.fn(), onQuote: jest.fn(),
} as unknown as Interactions;
const post = (o: Partial<Post> = {}) => ({ id: 1, text: "t", username: "u", likes: 0, reposts: 0, shares: 0, saves: 0, laughs: 0, unix_timestamp: 0, ...o }) as Post;

describe("SafePost", () => {
  it("covers the mode's drawing and the note behind a warning, keeping the actions", () => {
    render(<SafePost post={post({ content_warning: "gore", community_note: { id: 1, text: "Context.", source_url: null } })} index={0} interactions={interactions}><p>drawing</p></SafePost>);
    expect(screen.queryByText("drawing")).not.toBeInTheDocument();
    expect(screen.queryByText(/Context\./)).not.toBeInTheDocument();
    expect(moreAction("Like")).toHaveAttribute("title", "Like");
    fireEvent.click(screen.getByRole("button", { name: "Show post" }));
    expect(screen.getByText("drawing")).toBeInTheDocument();
    expect(screen.getByText(/Context\./)).toBeInTheDocument();
  });

  it("labels an AI post and can leave out the actions", () => {
    render(<SafePost post={post({ ai_label: "author" })} index={0} interactions={interactions} hideActions><p>drawing</p></SafePost>);
    expect(screen.getByText(/AI-generated/)).toBeInTheDocument();
    expect(screen.queryByTitle("Like")).not.toBeInTheDocument();
  });

  it("plays a shared widget in every mode, behind the warning when there is one", () => {
    const widget = { id: 9, title: "Tidepool", icon_emoji: null, width: 400, height: 300 };
    const { unmount } = render(<SafePost post={post({ widget })} index={0} interactions={interactions}><p>drawing</p></SafePost>);
    expect(screen.getByRole("button", { name: "Play Tidepool" })).toBeInTheDocument();
    unmount();
    render(<SafePost post={post({ widget, content_warning: "flashing" })} index={0} interactions={interactions}><p>drawing</p></SafePost>);
    expect(screen.queryByRole("button", { name: "Play Tidepool" })).not.toBeInTheDocument();
  });
});
