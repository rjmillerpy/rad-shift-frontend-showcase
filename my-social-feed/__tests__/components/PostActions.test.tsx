import React, { type ComponentProps } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import PostActions from "@/components/PostActions";
import { navigation } from "@/components/learning/ReadTogether";

let mockReadingView = false;

jest.mock("@/hooks/useReadingSettings", () => ({
  useReadingSettings: () => ({ readingView: mockReadingView }),
}));

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));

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

function openMore() {
  fireEvent.click(screen.getByRole("button", { name: "more" }));
  return screen.getByRole("group", { name: "more actions" });
}

beforeEach(() => {
  mockReadingView = false;
});

describe("PostActions presentations", () => {
  it("keeps the compact toolbar visible and suppresses zero counts", () => {
    setup();

    for (const name of ["react", "reply", "save", "more"]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }

    expect(screen.queryByText("0")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Like" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Repost" })).not.toBeInTheDocument();

    const panel = openMore();

    expect(within(panel).getByRole("button", { name: "Like" }))
      .toHaveTextContent("17");

    expect(within(panel).queryByText("0")).not.toBeInTheDocument();
  });

  it("offers a call about this post at the end of more", () => {
    setup();

    const panel = openMore();
    const call = within(panel).getByRole("link", { name: "make a call" });

    expect(call).toHaveAttribute("href", "/calls?post=42");
  });

  it("offers reading together immediately after make a call", () => {
    setup({ signedIn: true });
    const panel = openMore();
    const call = within(panel).getByRole("link", { name: "make a call" });
    const read = within(panel).getByRole("button", { name: "read with a few people" });
    expect(call.nextElementSibling).toBe(read);
    expect(read).toHaveClass("rs-action");
  });

  it("sends signed-out readers to login", () => {
    const go = jest.spyOn(navigation, "go").mockImplementation(() => {});
    try {
      setup({ signedIn: false });
      const panel = openMore();
      fireEvent.click(within(panel).getByRole("button", { name: "read with a few people" }));
      expect(go).toHaveBeenCalledWith("/login");
    } finally {
      go.mockRestore();
    }
  });

  it("opens more, inherits paper ink, and returns focus on Escape", () => {
    setup();

    const more = screen.getByRole("button", { name: "more" });
    expect(more).toHaveAttribute("aria-expanded", "false");

    const panel = openMore();

    expect(more).toHaveAttribute("aria-expanded", "true");
    expect(panel.closest("[data-post-surface]"))
      .toHaveAttribute("data-post-surface", "paper");

    expect(within(panel).getByRole("button", { name: "Report" })).toHaveFocus();
    expect(within(panel).queryByText("0")).not.toBeInTheDocument();

    fireEvent.keyDown(document.activeElement!, { key: "Escape" });

    expect(more).toHaveAttribute("aria-expanded", "false");
    expect(more).toHaveFocus();
    expect(screen.queryByRole("group", { name: "more actions" }))
      .not.toBeInTheDocument();
  });

  it("closes on an outside pointer press", () => {
    setup();

    const more = screen.getByRole("button", { name: "more" });
    openMore();

    fireEvent.pointerDown(screen.getByRole("button", { name: "Outside" }));

    expect(more).toHaveAttribute("aria-expanded", "false");
  });

  it.each(["compact", "standard", "expanded", "full"] as const)(
    "reaches report in two clicks in %s",
    (variant) => {
      setup({ variant });

      openMore();
      fireEvent.click(screen.getByRole("button", { name: "Report" }));

      expect(screen.getByRole("dialog", { name: "Report post" }))
        .toBeInTheDocument();

      expect(screen.queryByRole("group", { name: "more actions" }))
        .not.toBeInTheDocument();
    },
  );

  it("keeps repost, share, quote and group chat in standard more", () => {
    const props = setup({ variant: "standard" });

    openMore();

    expect(screen.getByRole("button", { name: "Share" }))
      .toHaveAttribute("id", "share-btn-42");

    expect(screen.getByRole("button", { name: "Quote" })).toBeInTheDocument();

    expect(screen.getByRole("link", { name: "Send to a group chat" }))
      .toHaveAttribute("href", "/groups?share=42");

    fireEvent.click(screen.getByRole("button", { name: "Repost" }));
    expect(props.onRepost).toHaveBeenCalledWith(42);
  });

  it("retains expanded counts and the report action inside more", () => {
    setup({ variant: "expanded" });

    openMore();

    expect(screen.getByRole("button", { name: "Report" })).toBeInTheDocument();
    expect(screen.queryByText("0")).not.toBeInTheDocument(); // zero counts aren't shown
  });

  it("hides every numeric action count in reading view", () => {
    mockReadingView = true;

    setup({
      variant: "expanded",
      reactions: { helpful: 12, fair_point: 1 },
      counts: {
        likes: 17,
        reposts: 13,
        shares: 8,
        saves: 7,
        laughs: 6,
        replies: 5,
        quotes: 4,
        slop: 3,
      },
    });

    expect(screen.getByText("helpful")).toBeInTheDocument();
    expect(screen.getByText("fair point")).toBeInTheDocument();

    openMore();

    for (const count of ["17", "13", "12", "8", "7", "6", "5", "4", "3", "0"]) {
      expect(screen.queryByText(count)).not.toBeInTheDocument();
    }

    expect(document.querySelector(".rs-action-count")).toBeNull();

    for (const name of ["Like", "Laugh", "Repost", "Share", "Report"]) {
      expect(screen.getByRole("button", { name })).toBeEnabled();
    }
  });

  it("retains the compact reply link when no handler is available", () => {
    setup({ onToggleReplies: undefined });

    expect(screen.getByRole("link", { name: "reply" }))
      .toHaveAttribute("href", "/post/42");
  });

  it("preserves embedded reader test ids and external report handling", () => {
    const onOpenReport = jest.fn();

    setup({
      actionTestIdPrefix: "reader",
      onOpenReport,
      linkTarget: "_blank",
    });

    expect(screen.getByTestId("reader-save")).toBeInTheDocument();
    expect(screen.getByTestId("reader-react")).toBeInTheDocument();

    openMore();

    expect(screen.getByTestId("reader-like")).toBeInTheDocument();

    expect(screen.getByRole("link", { name: "Send to a group chat" }))
      .toHaveAttribute("target", "_blank");

    fireEvent.click(screen.getByTestId("reader-report"));

    expect(onOpenReport).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
