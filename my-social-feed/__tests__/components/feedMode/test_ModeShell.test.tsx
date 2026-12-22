import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { useReducedMotion } from "motion/react";
import ModeShell, {
  type ModeTheme,
} from "@/components/feedMode/ModeShell";
import type { Feed, FeedTab } from "@/hooks/useFeed";
import type { Post } from "@/types/post";

jest.mock("motion/react", () => ({
  ...jest.requireActual("motion/react"),
  useReducedMotion: jest.fn(),
}));

const mockPush = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
  usePathname: () => "/",
}));

jest.mock("next/link", () => function MockLink({
  children,
  href,
  ...props
}: {
  children: React.ReactNode;
  href: string;
}) {
  return React.createElement("a", { href, ...props }, children);
});

jest.mock("@/components/FloatingButtons", () => () => null);

jest.mock("@/components/feedMode/SavedForLaterCard", () => () => null);

const theme: ModeTheme = {
  background: "#fff",
  text: "#000",
  muted: "#666",
  border: "#ccc",
  activeBackground: "#000",
  activeText: "#fff",
};

const feed = (overrides: Partial<Feed> = {}): Feed => ({
  posts: [],
  setPosts: jest.fn(),
  loading: false,
  hasMore: false,
  error: null,
  loadMore: jest.fn(),
  ...overrides,
});

const onePost: Post[] = [{
  id: 1,
  text: "hi",
  username: "u",
  likes: 0,
  reposts: 0,
  shares: 0,
  saves: 0,
  laughs: 0,
  unix_timestamp: 0,
}];

function posts(count: number): Post[] {
  return Array.from({ length: count }, (_, index) => ({
    ...onePost[0]!,
    id: index + 1,
  }));
}

function shell(
  value: Feed,
  onTabChange = jest.fn(),
  hideLoadMore = false,
) {
  return render(
    <ModeShell
      title="Mode"
      theme={theme}
      tab="algo"
      onTabChange={onTabChange}
      feed={value}
      loadingText="Loading it"
      emptyText="Nothing here"
      hideLoadMore={hideLoadMore}
    >
      <div>the layout</div>
    </ModeShell>,
  );
}

function SwitchingShell() {
  const [tab, setTab] = React.useState<FeedTab>("algo");

  return (
    <ModeShell
      title="Mode"
      theme={theme}
      tab={tab}
      onTabChange={setTab}
      feed={feed({ posts: onePost })}
    >
      <div>{tab} content</div>
    </ModeShell>
  );
}

beforeEach(() => {
  mockPush.mockClear();
  jest.mocked(useReducedMotion).mockReturnValue(false);
});

describe("ModeShell", () => {
  it("switches instantly without motion styles under reduced motion", () => {
    jest.mocked(useReducedMotion).mockReturnValue(true);
    render(<SwitchingShell />);

    const following = screen.getByRole("tab", { name: "Following" });
    fireEvent.click(following);

    expect(following).toHaveAttribute("aria-selected", "true");
    expect(screen.queryByText("algo content")).not.toBeInTheDocument();

    const panel = screen.getByText("following content").parentElement!;
    const tabs = screen.getByRole("tablist");

    for (const element of [
      panel,
      tabs,
      ...Array.from(tabs.querySelectorAll<HTMLElement>("*")),
    ]) {
      expect(element.style.transform).toBe("");
      expect(element.style.opacity).toBe("");
    }
  });

  it("shows only the new panel and updates selection with motion on", () => {
    render(<SwitchingShell />);

    fireEvent.click(screen.getByRole("tab", { name: "Following" }));

    expect(screen.getByText("following content")).toBeInTheDocument();
    expect(screen.queryByText("algo content")).not.toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Following" }))
      .toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "my algo" }))
      .toHaveAttribute("aria-selected", "false");
  });

  it("shows the title and both tabs, the current one selected", () => {
    shell(feed());

    expect(screen.getByRole("heading", { name: "Mode" }))
      .toBeInTheDocument();

    expect(screen.getByRole("tab", { name: "my algo" }))
      .toHaveAttribute("aria-selected", "true");

    expect(screen.getByRole("tab", { name: "Following" }))
      .toHaveAttribute("aria-selected", "false");

    expect(screen.getByRole("link", { name: "tune" }))
      .toHaveAttribute("href", "/settings/algo");
  });

  it("switches tabs", () => {
    const onTabChange = jest.fn();

    shell(feed(), onTabChange);

    fireEvent.click(screen.getByRole("tab", { name: "Following" }));

    expect(onTabChange).toHaveBeenCalledWith("following");
  });

  it("supports keyboard navigation between tabs", () => {
    const onTabChange = jest.fn();

    shell(feed(), onTabChange);

    fireEvent.keyDown(screen.getByRole("tab", { name: "my algo" }), {
      key: "ArrowRight",
    });

    expect(onTabChange).toHaveBeenCalledWith("following");
    expect(screen.getByRole("tab", { name: "Following" })).toHaveFocus();
  });

  it("shows loading and empty states without a layout", () => {
    const { rerender } = shell(feed({ loading: true }));

    expect(screen.getByText("Loading it")).toBeInTheDocument();

    rerender(
      <ModeShell
        title="Mode"
        theme={theme}
        tab="algo"
        onTabChange={jest.fn()}
        feed={feed()}
        emptyText="Nothing here"
      >
        <div>the layout</div>
      </ModeShell>,
    );

    expect(screen.getByText("Nothing here")).toBeInTheDocument();
    expect(screen.queryByText("the layout")).not.toBeInTheDocument();
  });

  it("shows a failed load as an alert", () => {
    shell(feed({ error: "Couldn't load posts." }));

    expect(screen.getByRole("alert"))
      .toHaveTextContent("Couldn't load posts.");
  });

  it("draws the layout and loads more on request", () => {
    const loadMore = jest.fn();

    shell(feed({
      posts: onePost,
      hasMore: true,
      loadMore,
    }));

    expect(screen.getByText("the layout")).toBeInTheDocument();

    fireEvent.click(screen.getByTestId("load-more"));

    expect(loadMore).toHaveBeenCalled();
  });

  it("offers no load more at the end of the feed", () => {
    shell(feed({ posts: onePost, hasMore: false }));

    expect(screen.queryByTestId("load-more")).not.toBeInTheDocument();
  });

  it("shows a polite stopping point in place of load more", () => {
    const showFiveMore = jest.fn();

    shell(feed({
      posts: posts(20),
      hasMore: true,
      atStoppingPoint: true,
      showFiveMore,
    }));

    expect(screen.getByRole("status"))
      .toHaveTextContent("ok that's 20");

    expect(screen.getByText("ur call")).toBeInTheDocument();
    expect(screen.queryByTestId("load-more")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "5 more" }));

    expect(showFiveMore).toHaveBeenCalledTimes(1);
  });

  it("lets the reader leave or switch modes", () => {
    shell(feed({
      posts: posts(20),
      hasMore: true,
      atStoppingPoint: true,
      showFiveMore: jest.fn(),
    }));

    fireEvent.click(screen.getByRole("button", { name: "leave" }));

    expect(mockPush).toHaveBeenCalledWith("/");

    expect(screen.getByRole("link", { name: "switch modes" }))
      .toHaveAttribute("href", "/");
  });

  it("never displays a stopping card for self-managed modes", () => {
    const setSelfManaged = jest.fn();

    shell(
      feed({
        posts: posts(20),
        hasMore: true,
        atStoppingPoint: true,
        showFiveMore: jest.fn(),
        setSelfManaged,
      }),
      jest.fn(),
      true,
    );

    expect(setSelfManaged).toHaveBeenCalledWith(true);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.queryByTestId("load-more")).not.toBeInTheDocument();
  });

  it("keeps normal loading controls with no stopping point", () => {
    shell(feed({
      posts: posts(40),
      hasMore: true,
      atStoppingPoint: false,
    }));

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.getByTestId("load-more")).toBeInTheDocument();
  });
});
