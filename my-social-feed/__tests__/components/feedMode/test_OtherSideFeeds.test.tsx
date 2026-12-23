import React from "react";
import { act, render, screen } from "@testing-library/react";
import ModeShell, { type ModeTheme } from "@/components/feedMode/ModeShell";
import SafePost, { type Interactions } from "@/components/feedMode/SafePost";
import AgoraPage from "@/app/agora/page";
import { useFeed, type Feed } from "@/hooks/useFeed";
import { useReadingSettings } from "@/hooks/useReadingSettings";
import type { Post } from "@/types/post";
import api from "@/lib/api";

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn() },
}));
jest.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ token: "reader" }),
}));
jest.mock("@/hooks/useFeed", () => ({
  FEED_TABS: ["algo", "following"],
  useFeed: jest.fn(),
}));
jest.mock("@/hooks/useReadingSettings", () => ({
  useReadingSettings: jest.fn(),
}));
jest.mock("@/hooks/useSeen", () => ({ useSeen: () => null }));
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
}));
jest.mock("next/image", () => () => null);
jest.mock("@/components/FloatingButtons", () => () => null);
jest.mock("@/components/feedMode/RecallCard", () => () => null);
jest.mock("@/components/feedMode/SavedForLaterCard", () => () => null);
jest.mock("@/components/feedMode/ReadingControls", () => ({
  ReadingViewSwitch: () => null,
  StoppingPoint: () => null,
  TuneLink: () => null,
}));
jest.mock("@/components/PostCard", () => () => null);
jest.mock("@/components/PostActions", () => () => null);
jest.mock("@/components/postActionState", () => ({
  postActionState: () => ({}),
}));
jest.mock("@/components/CommunityNote", () => () => null);
jest.mock("@/components/WidgetEmbed", () => () => null);
jest.mock("@/components/AiLabelBadge", () => () => null);
jest.mock("@/components/AutomatedBadge", () => () => null);
jest.mock("@/components/feedMode/WarningCover", () => (
  ({ children }: { children: React.ReactNode }) => children
));
jest.mock("motion/react", () => ({
  useReducedMotion: () => true,
  AnimatePresence: ({ children }: { children: React.ReactNode }) => children,
  motion: {
    div: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
    span: "span",
  },
}));

const get = api.get as jest.Mock;
const posts = Array.from({ length: 25 }, (_, index) => ({
  id: 101 + index,
  username: `reader${index + 1}`,
  text: `ordinary ${index + 1}`,
  unix_timestamp: 1700000000,
})) as Post[];
const other = {
  id: 501,
  username: "Ren",
  text: "A different perspective",
  unix_timestamp: 1700000000,
} as Post;
const interactions = { token: "reader" } as Interactions;
const theme: ModeTheme = {
  background: "white",
  text: "black",
  muted: "gray",
  border: "gray",
  activeBackground: "black",
  activeText: "white",
};

function feed(items: Post[]): Feed {
  return {
    posts: items,
    setPosts: jest.fn(),
    loading: false,
    loadingMore: false,
    error: null,
    hasMore: false,
    loadMore: jest.fn(),
  } as Feed;
}

function Mode({ items = posts, managed = false }) {
  return (
    <ModeShell title="newspaper" theme={theme} tab="algo"
      onTabChange={jest.fn()} feed={feed(items)} hideLoadMore={managed}>
      {items.map((post, index) => (
        <SafePost key={post.id} post={post} index={index} interactions={interactions}>
          <article>{post.text}</article>
        </SafePost>
      ))}
    </ModeShell>
  );
}

beforeEach(() => {
  jest.clearAllMocks();
  get.mockResolvedValue({ data: { post: other } });
  (useFeed as jest.Mock).mockReturnValue(feed(posts));
  (useReadingSettings as jest.Mock).mockReturnValue({
    readingView: false,
    stopAfter: 25,
  });
});

it("inserts once after SafePost 20 in a 25-post mode feed", async () => {
  const { rerender } = render(<Mode items={posts.slice(0, 19)} />);
  expect(get).not.toHaveBeenCalled();
  rerender(<Mode />);
  const card = await screen.findByRole("region", { name: "from the other side" });
  expect(card).toHaveTextContent(other.text);
  expect(screen.getAllByRole("article")).toHaveLength(25);
  const order = document.querySelectorAll("article, section[aria-label='from the other side']");
  expect(order[19]).toHaveTextContent("ordinary 20");
  expect(order[20]).toBe(card);
  expect(order[21]).toHaveTextContent("ordinary 21");
  rerender(<Mode items={[...posts, other]} />);
  expect(screen.queryByText("from the other side")).toBeNull();
  expect(get).toHaveBeenCalledTimes(1);
  expect(get).toHaveBeenCalledWith("/learning/other-side");
});

it("does not fetch for self-managed mode feeds", () => {
  render(<Mode managed />);
  expect(get).not.toHaveBeenCalled();
});

it("inserts a separate Agora table row after post 20", async () => {
  const { rerender } = render(<AgoraPage />);
  const card = await screen.findByRole("region", { name: "from the other side" });
  const row = card.closest("tr");
  expect(row?.previousElementSibling).toBe(screen.getByTestId("post-row-120"));
  expect(row?.nextElementSibling).toBe(screen.getByTestId("post-row-121"));
  expect(card.closest("td")).toHaveAttribute("colspan", "5");
  expect(screen.getAllByTestId(/^post-row-/)).toHaveLength(25);
  expect(screen.getByText(other.text).closest("a")).toHaveAttribute("href", "/agora/501");
  (useFeed as jest.Mock).mockReturnValue(feed([...posts, other]));
  rerender(<AgoraPage />);
  await act(async () => {});
  expect(screen.queryByText("from the other side")).toBeNull();
  expect(get).toHaveBeenCalledTimes(1);
  expect(get).toHaveBeenCalledWith("/learning/other-side");
});
