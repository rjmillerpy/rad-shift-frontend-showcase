import React from "react";
import { render, screen, within } from "@testing-library/react";
import MosaicPage from "@/app/mosaic/page";
import { useFeed } from "@/hooks/useFeed";
import { fullText } from "../../../test-utils/fullText";
import type { Post } from "@/types/post";

jest.mock("@/hooks/useFeed", () => ({
  useFeed: jest.fn(),
}));

jest.mock("@/hooks/usePostInteractions", () => ({
  usePostInteractions: () => ({}),
}));

jest.mock("@/components/PostActions", () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock("@/components/postActionState", () => ({
  postActionState: () => ({}),
}));

jest.mock("@/components/feedMode/ModeShell", () => ({
  __esModule: true,
  default: ({
    title,
    subtitle,
    loadingText,
    children,
  }: {
    title: string;
    subtitle: React.ReactNode;
    loadingText: string;
    children: React.ReactNode;
  }) => (
    <main>
      <h1>{title}</h1>
      {subtitle}
      <p>{loadingText}</p>
      {children}
    </main>
  ),
}));

jest.mock("next/link", () => {
  return function Link(props: React.AnchorHTMLAttributes<HTMLAnchorElement>) {
    return <a {...props} />;
  };
});

function post(overrides: Partial<Post> = {}): Post {
  return {
    id: 1,
    username: "BookWorm",
    text: "My Favourite Book",
    unix_timestamp: 1700000000,
    likes: 0,
    reposts: 0,
    shares: 0,
    saves: 0,
    laughs: 0,
    ...overrides,
  };
}

function show(posts: Post[]) {
  jest.mocked(useFeed).mockReturnValue({
    posts,
    setPosts: jest.fn(),
  } as unknown as ReturnType<typeof useFeed>);

  return render(<MosaicPage />);
}

beforeEach(() => {
  jest.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(800);
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("Mosaic tile case", () => {
  it("uses lower-case site copy for the mode and its instructions", () => {
    show([post()]);

    expect(screen.getByRole("heading", { name: "mosaic" })).toBeInTheDocument();
    expect(screen.getByText("open a tile to read the post. use ••• for actions."))
      .toBeInTheDocument();
    expect(screen.getByText("loading mosaic...")).toBeInTheDocument();
  });

  it("keeps the warning, username and AI acronym in their own case", () => {
    show([post({
      text: "Hidden Words",
      content_warning: "TV Spoilers",
      ai_label: "author",
      automated: true,
      image_url: "https://img.test/Hidden.jpg",
      video_url: "https://img.test/Hidden.mp4",
    })]);

    const tile = screen.getByRole("link", { name: "open post by BookWorm" });

    expect(tile).toHaveAttribute("href", "/post/1");
    expect(within(tile).getByText(fullText("⚠ content warning: TV Spoilers")))
      .toHaveAttribute("data-testid", "warning-1");
    expect(within(tile).getByText("TV Spoilers")).toHaveClass("keep-case");
    expect(within(tile).getByText("AI-generated")).toHaveClass("keep-case");
    expect(within(tile).getByText("automated")).toBeInTheDocument();
    expect(within(tile).getByText("@BookWorm")).toHaveClass("keep-case");
    expect(within(tile).queryByText(/Hidden Words/)).not.toBeInTheDocument();
    expect(within(tile).queryByText("▶ Video")).not.toBeInTheDocument();
    expect(tile.querySelector("img")).toBeNull();
  });

  it("leaves the author's open words and username intact", () => {
    show([post()]);

    const tile = screen.getByTestId("tile-1");

    expect(within(tile).getByText("My Favourite Book")).toHaveClass("keep-case");
    expect(within(tile).getByText("@BookWorm")).toHaveClass("keep-case");
    expect(within(tile).queryByText(/content warning:/)).not.toBeInTheDocument();
  });

  it.each([
    ["video", { video_url: "https://img.test/Clip.mp4" }, "▶ Video"],
    ["audio", { audio_url: "https://img.test/Clip.mp3" }, "♫ audio"],
  ] as const)("uses lower-case site copy for %s", (_kind, media, label) => {
    show([post(media)]);

    const tile = screen.getByTestId("tile-1");

    expect(within(tile).getByText(label)).toBeInTheDocument();
    expect(within(tile).getByText("My Favourite Book")).toHaveClass("keep-case");
  });
});
