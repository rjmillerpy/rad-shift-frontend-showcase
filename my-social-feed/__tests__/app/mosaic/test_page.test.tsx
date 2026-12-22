import React from "react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { render, screen, fireEvent, waitFor, act, within } from "@testing-library/react";
import api from "@/lib/api";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn(), patch: jest.fn(), interceptors: { request: { use: jest.fn() }, response: { use: jest.fn() } }, defaults: { baseURL: "", headers: { common: {} } } } }));
const mockedApi = api as jest.Mocked<typeof api>;
const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
  usePathname: () => "/mosaic",
}));
jest.mock("next/link", () => ({ children, href, ...props }: any) => React.createElement("a", { href, ...props }, children));

import MosaicPage from "@/app/mosaic/page";

const makePost = (id: number, text: string, overrides: any = {}) => ({
  id, text, username: `user${id}`, likes: id, reposts: 0, shares: 0, saves: 0, laughs: id,
  unix_timestamp: 1700000000 + id * 60, post_metadata: {}, profile_picture_url: null,
  image_url: null, video_url: null, audio_url: null, image_urls: null,
  liked_by_me: false, laughed_by_me: false, saved_by_me: false,
  replies_count: 0, quotes_count: 0, slop_count: 0, ...overrides,
});

const samplePosts = [
  makePost(1, "Short text post"),
  makePost(2, "Image post", { image_url: "https://img.com/pic.jpg" }),
  makePost(3, "A".repeat(400)),
  makePost(4, "Video post", { video_url: "https://vid.com/v.mp4" }),
  makePost(5, "Audio post", { audio_url: "https://aud.com/a.mp3" }),
];

const mosaicCss = readFileSync(
  resolve(__dirname, "../../../src/app/mosaic/mosaic.module.css"),
  "utf8",
).replace(/\s+/g, "");

let gridWidth = 1000;
let widthSpy: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  localStorage.clear();
  gridWidth = 1000;

  // jsdom has no layout engine. Supply the measured width only for the grid.
  const originalWidth = Object.getOwnPropertyDescriptor(
    Element.prototype,
    "clientWidth",
  )!.get!;

  widthSpy = jest.spyOn(Element.prototype, "clientWidth", "get")
    .mockImplementation(function (this: Element) {
      if (this.getAttribute("data-testid") === "mosaic-grid") return gridWidth;
      return originalWidth.call(this);
    });

  mockedApi.get.mockResolvedValue({ data: { posts: samplePosts, has_more: true } });
});

afterEach(() => {
  widthSpy.mockRestore();
});

describe("MosaicPage", () => {
  it("renders the mosaic header", async () => {
    await act(async () => { render(<MosaicPage />); });
    await waitFor(() => expect(screen.getByText("mosaic")).toBeInTheDocument());
  });

  it("renders the grid", async () => {
    await act(async () => { render(<MosaicPage />); });
    await waitFor(() => expect(screen.getByTestId("mosaic-grid")).toBeInTheDocument());
  });

  it("renders tiles for each post", async () => {
    await act(async () => { render(<MosaicPage />); });
    await waitFor(() => {
      expect(screen.getByTestId("tile-1")).toBeInTheDocument();
      expect(screen.getByTestId("tile-2")).toBeInTheDocument();
      expect(screen.getByTestId("tile-3")).toBeInTheDocument();
    });
  });

  it("shows username badge on tiles", async () => {
    await act(async () => { render(<MosaicPage />); });
    await waitFor(() => {
      expect(screen.getByText("@user1")).toBeInTheDocument();
    });
  });

  it("shows the author and image-post text on hover", async () => {
    await act(async () => { render(<MosaicPage />); });
    const tile = await screen.findByTestId("tile-2");

    expect(within(tile).queryByText("Image post")).not.toBeInTheDocument();
    fireEvent.mouseEnter(tile);

    const hover = screen.getByTestId("hover-2");
    expect(within(hover).getByText("@user2")).toBeInTheDocument();
    expect(within(hover).getByText("Image post")).toBeInTheDocument();
  });

  it("hides hover on mouse leave", async () => {
    await act(async () => { render(<MosaicPage />); });
    await waitFor(() => expect(screen.getByTestId("tile-1")).toBeInTheDocument());

    fireEvent.mouseEnter(screen.getByTestId("tile-1"));
    expect(screen.getByTestId("hover-1")).toBeInTheDocument();

    fireEvent.mouseLeave(screen.getByTestId("tile-1"));
    expect(screen.queryByTestId("hover-1")).not.toBeInTheDocument();
  });

  it("navigates to post detail on tile click", async () => {
    await act(async () => { render(<MosaicPage />); });
    await waitFor(() => expect(screen.getByTestId("tile-1")).toBeInTheDocument());

    // A real link supports keyboard focus and opening in another tab.
    const tile = screen.getByTestId("tile-1");
    expect(tile.tagName).toBe("A");
    expect(tile).toHaveAttribute("href", "/post/1");
  });

  it("shows tabs for my algo and Following", async () => {
    await act(async () => { render(<MosaicPage />); });
    await waitFor(() => {
      expect(screen.getByText("my algo")).toBeInTheDocument();
      expect(screen.getByText("Following")).toBeInTheDocument();
    });
  });

  it("switches to following tab", async () => {
    localStorage.setItem("token", "test-token");
    await act(async () => { render(<MosaicPage />); });
    const following = await screen.findByText("Following");

    await act(async () => { fireEvent.click(following); });

    expect(mockedApi.get).toHaveBeenCalledWith(
      expect.stringContaining("/posts/following"), expect.any(Object),
    );
  });

  it("shows load more button when has_more", async () => {
    await act(async () => { render(<MosaicPage />); });
    expect(await screen.findByRole("button", { name: /load more/i })).toBeInTheDocument();
  });

  it("hides load more when no more posts", async () => {
    mockedApi.get.mockResolvedValue({ data: { posts: samplePosts, has_more: false } });
    await act(async () => { render(<MosaicPage />); });
    await screen.findByTestId("tile-1");
    expect(screen.queryByRole("button", { name: /load more/i })).not.toBeInTheDocument();
  });

  it("shows video play indicator", async () => {
    await act(async () => { render(<MosaicPage />); });
    const videoTile = await screen.findByTestId("tile-4");
    expect(within(videoTile).getByText("▶ Video")).toBeVisible();
  });

  it("shows multi-image count indicator", async () => {
    const multiImg = makePost(10, "Multi", {
      image_url: "https://img.com/1.jpg",
      image_urls: [
        "https://img.com/1.jpg",
        "https://img.com/2.jpg",
        "https://img.com/3.jpg",
      ],
    });
    mockedApi.get.mockResolvedValue({ data: { posts: [multiImg], has_more: false } });
    await act(async () => { render(<MosaicPage />); });
    const tile = await screen.findByTestId("tile-10");
    expect(within(tile).getByText("3 photos")).toBeVisible();
  });

  it("shows empty state", async () => {
    mockedApi.get.mockResolvedValue({ data: { posts: [], has_more: false } });
    await act(async () => { render(<MosaicPage />); });
    await waitFor(() => expect(screen.getByText(/no posts yet/)).toBeInTheDocument());
  });

  it("shows text on non-image tiles", async () => {
    await act(async () => { render(<MosaicPage />); });
    await waitFor(() => expect(screen.getByText("Short text post")).toBeInTheDocument());
  });

  it("shows engagement stats and reporting in the tile actions menu", async () => {
    // jsdom has no modal dialogs. Open and close them the way a browser does.
    const proto = HTMLDialogElement.prototype;
    const original = { showModal: proto.showModal, close: proto.close };
    proto.showModal = function showModal(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    };
    proto.close = function close(this: HTMLDialogElement) {
      this.removeAttribute("open");
      this.dispatchEvent(new Event("close"));
    };

    try {
      await act(async () => { render(<MosaicPage />); });

      const trigger = await screen.findByRole("button", {
        name: "more actions for @user1",
      });
      expect(trigger).toHaveAttribute("aria-haspopup", "dialog");

      fireEvent.click(trigger);

      const dialog = await screen.findByRole("dialog", { name: "post actions for @user1" });
      expect(dialog).toHaveAttribute("open");

      fireEvent.click(within(dialog).getByRole("button", { name: "more" }));
      const menu = within(dialog).getByRole("group", { name: "more actions" });

      const like = within(menu).getByRole("button", { name: "Like" });
      expect(like).toHaveTextContent(/like\s*1$/);
      expect(like).toHaveAttribute("aria-pressed", "false");

      const laugh = within(menu).getByRole("button", { name: "Laugh" });
      expect(laugh).toHaveTextContent(/laugh\s*1$/);

      expect(within(menu).getByRole("button", { name: "Report" })).toBeVisible();

      fireEvent.click(within(dialog).getByRole("button", { name: "close" }));
      expect(dialog).not.toHaveAttribute("open");
      expect(trigger).toHaveFocus();
    } finally {
      Object.assign(proto, original);
    }
  });

  describe("Honeycomb layout", () => {
    it("applies hexagon clip-path to tile links and faces", async () => {
      await act(async () => { render(<MosaicPage />); });
      const tile = await screen.findByTestId("tile-1");

      expect(tile.tagName).toBe("A");
      expect(tile.firstElementChild).toBeInTheDocument();

      // Jest's CSS module mapper does not apply the stylesheet to jsdom.
      expect(mosaicCss).toMatch(
        /\.tile\{[^}]*--hex:polygon\(50%1%,99%25\.5%,99%74\.5%,50%99%,1%74\.5%,1%25\.5%\)/,
      );
      expect(mosaicCss).toMatch(/\.grid\.tile\.link\{[^}]*clip-path:var\(--hex\)/);
      expect(mosaicCss).toMatch(/\.face\{[^}]*clip-path:var\(--hex\)/);
    });

    it("positions tile wrappers absolutely within the grid", async () => {
      await act(async () => { render(<MosaicPage />); });
      const tile = await screen.findByTestId("tile-1");
      const wrapper = tile.parentElement!;

      expect(wrapper.parentElement).toBe(screen.getByTestId("mosaic-grid"));
      expect(wrapper.style.left).toBe("0px");
      expect(wrapper.style.top).toBe("0px");
      expect(mosaicCss).toMatch(/\.tile\{[^}]*position:absolute/);
      expect(mosaicCss).toMatch(/\.grid\{[^}]*position:relative/);
    });

    it("places first tile at origin", async () => {
      await act(async () => { render(<MosaicPage />); });
      await waitFor(() => expect(screen.getByTestId("tile-1")).toBeInTheDocument());

      const tile = screen.getByTestId("tile-1");
      expect(tile.getAttribute("data-hex-x")).toBe("0");
      expect(tile.getAttribute("data-hex-y")).toBe("0");
    });

    it("offsets second-row tiles horizontally for interlocking", async () => {
      const manyPosts = Array.from({ length: 9 }, (_, i) => makePost(i + 1, `Post ${i + 1}`));
      mockedApi.get.mockResolvedValue({ data: { posts: manyPosts, has_more: false } });

      await act(async () => { render(<MosaicPage />); });
      await waitFor(() => expect(screen.getByTestId("tile-6")).toBeInTheDocument());

      const tile6 = screen.getByTestId("tile-6");
      const x = Number(tile6.getAttribute("data-hex-x"));
      expect(x).toBe(100);
      expect(tile6.parentElement!.style.left).toBe("100px");
    });

    it("overlaps rows vertically for honeycomb nesting", async () => {
      const manyPosts = Array.from({ length: 9 }, (_, i) => makePost(i + 1, `Post ${i + 1}`));
      mockedApi.get.mockResolvedValue({ data: { posts: manyPosts, has_more: false } });

      await act(async () => { render(<MosaicPage />); });
      const tile6 = await screen.findByTestId("tile-6");

      const height = Number.parseFloat(screen.getByTestId("tile-1").parentElement!.style.height);
      const y = Number(tile6.getAttribute("data-hex-y"));

      expect(height).toBeCloseTo(232);
      expect(y).toBeCloseTo(height * 0.75);
      expect(y).toBeLessThan(height);
      expect(Number.parseFloat(tile6.parentElement!.style.top)).toBeCloseTo(y);
    });

    it("tiles have uniform dimensions derived from the measured grid width", async () => {
      await act(async () => { render(<MosaicPage />); });
      await screen.findByTestId("tile-1");

      for (const post of samplePosts) {
        const wrapper = screen.getByTestId(`tile-${post.id}`).parentElement!;
        expect(Number.parseFloat(wrapper.style.width)).toBeCloseTo(200);
        expect(Number.parseFloat(wrapper.style.height)).toBeCloseTo(232);
      }
    });

    it("uses two interlocking columns on a narrow grid", async () => {
      gridWidth = 360;

      await act(async () => { render(<MosaicPage />); });

      const first = await screen.findByTestId("tile-1");
      const second = screen.getByTestId("tile-2");
      const third = screen.getByTestId("tile-3");

      expect(first.parentElement!.style.width).toBe("180px");
      expect(first.parentElement!.style.height).toBe("230px");
      expect(first).toHaveAttribute("data-hex-x", "0");
      expect(second).toHaveAttribute("data-hex-x", "180");
      expect(second).toHaveAttribute("data-hex-y", "0");
      expect(third).toHaveAttribute("data-hex-x", "90");
      expect(third).toHaveAttribute("data-hex-y", "172.5");
    });

    it("lifts hovered tiles and highlights keyboard-selected tiles", async () => {
      await act(async () => { render(<MosaicPage />); });
      const tile = await screen.findByTestId("tile-1");
      const wrapper = tile.parentElement!;

      expect(wrapper).toHaveAttribute("data-selected", "false");

      fireEvent.mouseEnter(tile);
      expect(screen.getByTestId("hover-1")).toBeInTheDocument();

      expect(mosaicCss).toMatch(
        /@media\(hover:hover\)\{\.tile:has\(\.link:hover\)\{[^}]*z-index:6/,
      );
      expect(mosaicCss).toMatch(
        /\.tile:has\(\.link:hover\)\{[^}]*filter:drop-shadow\(/,
      );
      expect(mosaicCss).toMatch(
        /\.tile:has\(\.link:hover\)\{[^}]*transform:translateY\(-4px\)/,
      );

      fireEvent.focus(tile);
      expect(wrapper).toHaveAttribute("data-selected", "true");

      fireEvent.focus(screen.getByTestId("tile-2"));
      expect(wrapper).toHaveAttribute("data-selected", "false");
      expect(screen.getByTestId("tile-2").parentElement).toHaveAttribute("data-selected", "true");
    });

    it("row 1 has fewer tiles than row 0 for staggered pattern", async () => {
      const manyPosts = Array.from({ length: 9 }, (_, i) => makePost(i + 1, `Post ${i + 1}`));
      mockedApi.get.mockResolvedValue({ data: { posts: manyPosts, has_more: false } });

      await act(async () => { render(<MosaicPage />); });
      await waitFor(() => expect(screen.getByTestId("tile-9")).toBeInTheDocument());

      const tile5y = parseInt(screen.getByTestId("tile-5").getAttribute("data-hex-y")!);
      const tile6y = parseInt(screen.getByTestId("tile-6").getAttribute("data-hex-y")!);
      expect(tile5y).toBe(0);
      expect(tile6y).toBeGreaterThan(0);

      const row1Tiles = [6, 7, 8, 9].map(id =>
        parseInt(screen.getByTestId(`tile-${id}`).getAttribute("data-hex-y")!)
      );
      expect(new Set(row1Tiles).size).toBe(1);
    });
  });

  it("shows only the warning on a tile whose post has one", async () => {
    mockedApi.get.mockResolvedValue({
      data: {
        posts: [makePost(7, "Hidden words", {
          content_warning: "gore",
          image_url: "https://img.com/x.jpg",
        })],
        has_more: false,
      },
    });

    await act(async () => { render(<MosaicPage />); });

    await waitFor(() => expect(screen.getByTestId("warning-7")).toHaveTextContent("content warning: gore"));

    expect(screen.queryByText("Hidden words")).not.toBeInTheDocument();
    expect(screen.getByTestId("tile-7")).not.toHaveTextContent("Hidden words");
    expect(screen.getByTestId("tile-7").querySelector("img")).toBeNull();

    fireEvent.mouseEnter(screen.getByTestId("tile-7"));

    expect(screen.queryByTestId("hover-7")).not.toBeInTheDocument();
    expect(screen.queryByText("Hidden words")).not.toBeInTheDocument();
    expect(screen.getByTestId("tile-7").querySelector("img")).toBeNull();
  });
});
