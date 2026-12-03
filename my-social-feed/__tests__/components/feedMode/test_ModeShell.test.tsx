import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import ModeShell, { type ModeTheme } from "@/components/feedMode/ModeShell";
import type { Feed } from "@/hooks/useFeed";
import type { Post } from "@/types/post";

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }), usePathname: () => "/" }));
jest.mock("next/link", () => ({ children, href, ...props }: { children: React.ReactNode; href: string }) => React.createElement("a", { href, ...props }, children));

const theme: ModeTheme = { background: "#fff", text: "#000", muted: "#666", border: "#ccc", activeBackground: "#000", activeText: "#fff" };
const feed = (overrides: Partial<Feed> = {}): Feed => ({
  posts: [], setPosts: jest.fn(), loading: false, hasMore: false, error: null, loadMore: jest.fn(), ...overrides,
});
const onePost = [{ id: 1, text: "hi", username: "u", likes: 0, reposts: 0, shares: 0, saves: 0, laughs: 0, unix_timestamp: 0 }] as Post[];

function shell(f: Feed, onTabChange = jest.fn()) {
  return render(
    <ModeShell title="Mode" theme={theme} tab="algo" onTabChange={onTabChange} feed={f} loadingText="Loading it" emptyText="Nothing here">
      <div>the layout</div>
    </ModeShell>,
  );
}

describe("ModeShell", () => {
  it("shows the title and both tabs, the current one selected", () => {
    shell(feed());
    expect(screen.getByRole("heading", { name: "Mode" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Discover" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "Following" })).toHaveAttribute("aria-selected", "false");
  });

  it("switches tabs", () => {
    const onTabChange = jest.fn();
    shell(feed(), onTabChange);
    fireEvent.click(screen.getByRole("tab", { name: "Following" }));
    expect(onTabChange).toHaveBeenCalledWith("following");
  });

  it("says it is loading, then that there is nothing, and draws no layout without posts", () => {
    const { rerender } = shell(feed({ loading: true }));
    expect(screen.getByText("Loading it")).toBeInTheDocument();
    rerender(<ModeShell title="Mode" theme={theme} tab="algo" onTabChange={jest.fn()} feed={feed()} emptyText="Nothing here"><div>the layout</div></ModeShell>);
    expect(screen.getByText("Nothing here")).toBeInTheDocument();
    expect(screen.queryByText("the layout")).not.toBeInTheDocument();
  });

  it("shows a failed load as an alert", () => {
    shell(feed({ error: "Couldn't load posts." }));
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't load posts.");
  });

  it("draws the mode's layout and loads more on request", () => {
    const loadMore = jest.fn();
    shell(feed({ posts: onePost, hasMore: true, loadMore }));
    expect(screen.getByText("the layout")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("load-more"));
    expect(loadMore).toHaveBeenCalled();
  });

  it("offers no load more at the end of the feed", () => {
    shell(feed({ posts: onePost, hasMore: false }));
    expect(screen.queryByTestId("load-more")).not.toBeInTheDocument();
  });
});
