import React, { type ComponentProps } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import PostActions from "@/components/PostActions";

jest.mock("@/lib/postCapture", () => ({
  capturePostScreenshot: jest.fn(),
  downloadMedia: jest.fn(),
  extensionFromUrl: jest.fn(),
  sanitizeFilename: jest.fn(),
}));

jest.mock("@/components/ReportModal", () => ({
  __esModule: true,
  default: () => <div role="dialog" aria-label="Report post" />,
}));

jest.mock("@/components/SlopModal", () => ({
  __esModule: true,
  default: () => <div role="dialog" aria-label="Mark as Slop" />,
}));

function setup(overrides: Partial<ComponentProps<typeof PostActions>> = {}) {
  const props: ComponentProps<typeof PostActions> = {
    postId: 42,
    index: 3,
    posterUsername: "reader",
    counts: {
      likes: 17,
      reposts: 0,
      shares: 0,
      saves: 0,
      laughs: 0,
      replies: 0,
      quotes: 0,
      slop: 0,
    },
    hasMetadata: true,
    metadataExpanded: false,
    onToggleMetadata: jest.fn(),
    onToggleLike: jest.fn(),
    onRepost: jest.fn(),
    onShare: jest.fn(),
    onToggleSave: jest.fn(() => false),
    onToggleLaugh: jest.fn(),
    onToggleReplies: jest.fn(),
    onMarkSlop: jest.fn(),
    onReport: jest.fn(),
    onQuote: jest.fn(),
    captureElementId: "post-42",
    variant: "compact",
    ...overrides,
  };
  render(
    <div data-post-surface="paper">
      <PostActions {...props} />
      <button type="button">Outside</button>
    </div>,
  );
  return props;
}

describe("PostActions presentations", () => {
  it("keeps compact actions visible and suppresses zero counts", () => {
    setup();
    expect(screen.getByRole("button", { name: "Like" })).toHaveTextContent("17");
    expect(screen.getByRole("button", { name: "Replies" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
    expect(screen.queryByText("0")).not.toBeInTheDocument();
    expect(screen.queryByText("Respond")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Repost" })).not.toBeInTheDocument();
  });

  it("opens More, inherits paper ink, and returns focus on Escape", () => {
    setup();
    const more = screen.getByRole("button", { name: "More" });
    expect(more).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(more);
    expect(more).toHaveAttribute("aria-expanded", "true");
    const panel = screen.getByRole("group", { name: "More actions" });
    expect(panel).toHaveAttribute("data-post-surface", "paper");
    expect(within(panel).getByRole("button", { name: "Report" })).toHaveFocus();
    expect(within(panel).queryByText("0")).not.toBeInTheDocument();
    fireEvent.keyDown(document.activeElement!, { key: "Escape" });
    expect(more).toHaveAttribute("aria-expanded", "false");
    expect(more).toHaveFocus();
    expect(screen.queryByRole("group", { name: "More actions" })).not.toBeInTheDocument();
  });

  it("closes on an outside pointer press", () => {
    setup();
    const more = screen.getByRole("button", { name: "More" });
    fireEvent.click(more);
    fireEvent.pointerDown(screen.getByRole("button", { name: "Outside" }));
    expect(more).toHaveAttribute("aria-expanded", "false");
  });

  it.each(["compact", "standard"] as const)("reaches Report in two clicks in %s", (variant) => {
    setup({ variant });
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    fireEvent.click(screen.getByRole("button", { name: "Report" }));
    expect(screen.getByRole("dialog", { name: "Report post" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "More actions" })).not.toBeInTheDocument();
  });

  it("keeps repost and share on the standard row", () => {
    const props = setup({ variant: "standard" });
    fireEvent.click(screen.getByRole("button", { name: "Repost" }));
    expect(props.onRepost).toHaveBeenCalledWith(42);
    expect(screen.getByRole("button", { name: "Share" })).toHaveAttribute("id", "share-btn-42");
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    expect(screen.getByRole("button", { name: "Quote" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Send to a group chat" }))
      .toHaveAttribute("href", "/groups?share=42");
  });

  it("retains the expanded groups, counts and direct report action", () => {
    setup({ variant: "expanded" });
    expect(screen.getByRole("group", { name: "Respond" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Report" })).toBeInTheDocument();
    expect(screen.getAllByText("0").length).toBeGreaterThan(0);
    expect(screen.queryByRole("button", { name: "More" })).not.toBeInTheDocument();
  });
});
