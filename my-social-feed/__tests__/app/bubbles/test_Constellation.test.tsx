import React from "react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, render, screen, fireEvent, within } from "@testing-library/react";
import Constellation from "@/app/bubbles/Constellation";
import type { TopicDef } from "@/app/bubbles/types";
import type { Post } from "@/types/post";

const mockPush = jest.fn();

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush }),
}));

const css = readFileSync(
  join(__dirname, "../../../src/app/bubbles/floating-posts.css"),
  "utf8",
);

const makePost = (overrides: Partial<Post> = {}): Post => ({
  id: 1, text: "Post one", username: "alice",
  likes: 0, reposts: 0, shares: 0, saves: 0, laughs: 0, unix_timestamp: 1700000000,
  ...overrides,
});

const makePosts = (n: number): Post[] =>
  Array.from({ length: n }, (_, i) => makePost({
    id: i + 1,
    text: `Post number ${i + 1}`,
    username: `user${i + 1}`,
  }));

const custom: TopicDef = { label: "Knitting", color: "#123456" };
const tech: TopicDef = { label: "Technology", color: "#e74c3c" };
const IMG = "https://cdn.example.com/a.jpg";
const IMG2 = "https://cdn.example.com/b.jpg";

type Props = React.ComponentProps<typeof Constellation>;

const setup = (overrides: Partial<Props> = {}) => {
  const handlers = {
    setCarouselIndex: jest.fn(),
    onTopicClick: jest.fn(),
    onPostClick: jest.fn(),
    onBack: jest.fn(),
    onHome: jest.fn(),
    onPaginate: jest.fn(),
    onQuickAction: jest.fn(),
  };

  const props: Props = {
    selectedPost: null,
    selectedTopic: custom,
    posts: makePosts(2),
    subcategories: [],
    dimensions: { w: 1000, h: 800 },
    token: null,
    profilePic: null,
    loadingPosts: false,
    visitedTopics: new Set(),
    visitedPosts: new Set(),
    carouselIndex: {},
    ...handlers,
    ...overrides,
  };

  const utils = render(<Constellation {...props} />);

  return {
    ...utils,
    ...handlers,
    update: (next: Partial<Props>) => {
      Object.assign(props, next);
      utils.rerender(<Constellation {...props} />);
    },
  };
};

const setViewport = (w: number, h: number) => {
  Object.defineProperty(window, "innerWidth", {
    configurable: true, writable: true, value: w,
  });
  Object.defineProperty(window, "innerHeight", {
    configurable: true, writable: true, value: h,
  });
};

const originalViewport = { w: window.innerWidth, h: window.innerHeight };
const originalMatchMedia = window.matchMedia;
const originalRAF = window.requestAnimationFrame;
const originalCAF = window.cancelAnimationFrame;
const originalHidden = Object.getOwnPropertyDescriptor(document, "hidden");

let frames: Map<number, FrameRequestCallback>;
let frameId: number;
let reduced: boolean;
let motionListeners: Set<() => void>;

function runFrame(time: number) {
  act(() => {
    const callbacks = Array.from(frames.values());
    frames.clear();
    callbacks.forEach((callback) => callback(time));
  });
}

function setReducedMotion(value: boolean) {
  act(() => {
    reduced = value;
    motionListeners.forEach((listener) => listener());
  });
}

function setHidden(value: boolean) {
  act(() => {
    Object.defineProperty(document, "hidden", {
      configurable: true,
      value,
    });
    document.dispatchEvent(new Event("visibilitychange"));
  });
}

function advance(ms: number) {
  act(() => {
    jest.advanceTimersByTime(ms);
  });
}

function postNode(id: number) {
  return screen.getByTitle(`Post number ${id}`)
    .closest<HTMLElement>(".floating-post")!;
}

function circleFor(node: HTMLElement) {
  const match = node.style.transform.match(
    /translate3d\(([-\d.]+)px,\s*([-\d.]+)px,/,
  );

  if (!match) throw new Error("Missing floating bubble transform");

  const diameter = parseFloat(
    node.style.getPropertyValue("--bubble-diameter"),
  );

  return {
    x: Number(match[1]) + diameter / 2,
    y: Number(match[2]) + diameter / 2,
    r: diameter / 2,
  };
}

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
  setViewport(1000, 800);

  frameId = 0;
  frames = new Map();
  reduced = false;
  motionListeners = new Set();

  Object.defineProperty(document, "hidden", {
    configurable: true,
    value: false,
  });

  window.requestAnimationFrame = jest.fn((callback: FrameRequestCallback) => {
    const id = ++frameId;
    frames.set(id, callback);
    return id;
  });

  window.cancelAnimationFrame = jest.fn((id: number) => {
    frames.delete(id);
  });

  window.matchMedia = jest.fn(() => ({
    get matches() { return reduced; },
    media: "(prefers-reduced-motion: reduce)",
    onchange: null,
    addEventListener: (_name: string, cb: () => void) => motionListeners.add(cb),
    removeEventListener: (_name: string, cb: () => void) => motionListeners.delete(cb),
    addListener: jest.fn(),
    removeListener: jest.fn(),
    dispatchEvent: jest.fn(),
  } as unknown as MediaQueryList));
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();

  window.requestAnimationFrame = originalRAF;
  window.cancelAnimationFrame = originalCAF;
  window.matchMedia = originalMatchMedia;

  if (originalHidden) {
    Object.defineProperty(document, "hidden", originalHidden);
  } else {
    Reflect.deleteProperty(document, "hidden");
  }

  setViewport(originalViewport.w, originalViewport.h);
});

describe("Constellation — topic centre", () => {
  it("keeps connections for stationary controls and floats posts separately", () => {
    const { container } = setup();

    expect(screen.getByText("Knitting")).toBeInTheDocument();

    for (const title of ["Back", "🎈", "More", "Post number 1", "Post number 2"]) {
      expect(screen.getByTitle(title)).toBeInTheDocument();
    }

    expect(container.querySelectorAll("svg line")).toHaveLength(6);
    expect(container.querySelectorAll(".floating-post")).toHaveLength(2);
    expect(postNode(1).style.transform).toContain("translate3d");
  });

  it.each([
    ["Back", "onBack"],
    ["🎈", "onHome"],
    ["More", "onPaginate"],
  ] as const)("clicking the %s control calls %s", (title, handler) => {
    const handlers = setup();
    fireEvent.click(screen.getByTitle(title));
    expect(handlers[handler]).toHaveBeenCalledTimes(1);
  });

  it("clicking a post bubble selects that post", () => {
    const posts = makePosts(2);
    const { onPostClick } = setup({ posts });

    fireEvent.click(screen.getByTitle("Post number 2"));
    expect(onPostClick).toHaveBeenCalledWith(posts[1]);
  });

  it("offers up to three subcategory chips and drills in as a non-feed topic", () => {
    const { onTopicClick } = setup({
      subcategories: ["rust", "gaming", "linux", "extra"],
    });

    expect(screen.getByTitle("rust")).toBeInTheDocument();
    expect(screen.getByTitle("linux")).toBeInTheDocument();
    expect(screen.queryByTitle("extra")).not.toBeInTheDocument();

    fireEvent.click(screen.getByTitle("gaming"));

    expect(onTopicClick).toHaveBeenCalledWith({
      label: "gaming", color: "#2ecc71", isFeed: false,
    });
  });

  it("adds micro-category chips for a known topic", () => {
    const { onTopicClick } = setup({ selectedTopic: tech });

    fireEvent.click(screen.getByTitle("AI"));

    expect(onTopicClick).toHaveBeenCalledWith({
      label: "AI", color: "#555", isFeed: false,
    });
  });

  it.each([
    ["small viewport keeps the field sparse", 400, 400, 5],
    ["default viewport", 1000, 800, 17],
    ["huge viewport is capped", 3000, 2000, 21],
  ] as const)("%s (%ix%i) shows %i of 30 posts", (_name, w, h, expected) => {
    setViewport(w, h);
    setup({ posts: makePosts(30), dimensions: { w, h } });

    expect(screen.getAllByTitle(/^Post number \d+$/)).toHaveLength(expected);
  });

  it.each([
    ["shown while loading", true],
    ["hidden otherwise", false],
  ] as const)("loading message is %s", (_name, loadingPosts) => {
    setup({ loadingPosts });

    expect(screen.queryAllByText("Loading posts...")).toHaveLength(
      loadingPosts ? 1 : 0,
    );
  });

  it.each([
    ["shown when logged in", "tok", 1],
    ["hidden when logged out", null, 0],
  ] as const)("pinned profile bubble is %s", (_name, token, count) => {
    setup({ token });
    expect(screen.queryAllByTestId("zoomed-profile-bubble")).toHaveLength(count);
  });

  it("ticks topics and posts the user has already visited", () => {
    setup({
      subcategories: ["Rust"],
      visitedTopics: new Set(["rust"]),
      visitedPosts: new Set([2]),
    });

    const ticked = screen.getAllByTestId("visited-indicator")
      .map((el) => el.closest("button")?.title);

    expect(ticked.sort()).toEqual(["Post number 2", "Rust"]);
  });
});

describe("Constellation — post centre", () => {
  const selected = makePost({
    id: 1,
    text: "Post number 1",
    post_metadata: { tags: ["rust", "gaming"] },
  });

  it("removes the centre post from the field and opens it on click", () => {
    setup({ selectedPost: selected, posts: makePosts(3) });

    const matches = screen.getAllByTitle("Post number 1");
    expect(matches).toHaveLength(1);

    fireEvent.click(matches[0]);
    expect(mockPush).toHaveBeenCalledWith("/post/1");
  });

  it("turns the post's tags into chips and drops duplicate subcategories", () => {
    setup({ selectedPost: selected, subcategories: ["Rust", "art"] });

    expect(screen.getAllByTitle(/^rust$/i)).toHaveLength(1);
    expect(screen.getByTitle("rust")).toBeInTheDocument();
    expect(screen.getAllByTitle("gaming")).toHaveLength(1);
    expect(screen.getByTitle("art")).toBeInTheDocument();
  });

  it("truncates a long centre post but keeps the full text as its title", () => {
    const text = "word ".repeat(100).trim();
    setup({ selectedPost: makePost({ id: 99, text }), posts: [] });

    const centre = screen.getByTitle(text);

    expect(centre.textContent).toMatch(/…$/);
    expect(centre.textContent!.length).toBeLessThan(text.length);
  });

  it("advances the centre carousel through setCarouselIndex", () => {
    const { setCarouselIndex } = setup({
      selectedPost: makePost({ id: 9, image_url: IMG, image_urls: [IMG, IMG2] }),
      posts: [],
    });

    fireEvent.click(screen.getByTestId("center-carousel-next"));

    const updater = setCarouselIndex.mock.calls[0][0] as (
      prev: Record<number, number>,
    ) => Record<number, number>;

    expect(updater({ 3: 2 })).toEqual({ 3: 2, 9: 1 });
  });
});

describe("Constellation — hover tooltip and quick actions", () => {
  it("shows the tooltip while hovering a post and hides it on leave", () => {
    setup();

    const bubble = screen.getByTitle("Post number 1");
    fireEvent.mouseEnter(bubble, { clientX: 100, clientY: 100 });

    expect(screen.getByTestId("post-tooltip")).toHaveTextContent("@user1");

    fireEvent.mouseLeave(bubble);
    expect(screen.queryByTestId("post-tooltip")).not.toBeInTheDocument();
  });

  it.each([
    ["just under the deep-read time", 10_000, false],
    ["past the deep-read time", 10_001, true],
  ] as const)("hovering %s (%ims) highlights=%s", (_name, hoveredMs, highlighted) => {
    const now = jest.spyOn(Date, "now").mockReturnValue(1_000_000);
    setup();

    const bubble = screen.getByTitle("Post number 1");
    const restingShadow = bubble.style.boxShadow;
    const otherShadow = screen.getByTitle("Post number 2").style.boxShadow;

    fireEvent.mouseEnter(bubble);
    now.mockReturnValue(1_000_000 + hoveredMs);
    fireEvent.mouseLeave(bubble);

    expect(screen.getByTitle("Post number 1").style.boxShadow !== restingShadow)
      .toBe(highlighted);

    expect(screen.getByTitle("Post number 2").style.boxShadow).toBe(otherShadow);
  });

  it("opens the quick-action menu at the cursor and runs the action", () => {
    const posts = makePosts(2);
    const { onQuickAction } = setup({ posts });

    fireEvent.contextMenu(screen.getByTitle("Post number 2"), {
      clientX: 50, clientY: 60,
    });

    const menu = screen.getByTestId("quick-action-menu");

    expect(menu.style.left).toBe("50px");
    expect(menu.style.top).toBe("60px");

    fireEvent.click(screen.getByTestId("quick-save"));

    expect(onQuickAction).toHaveBeenCalledWith("save", posts[1]);
    expect(screen.queryByTestId("quick-action-menu")).not.toBeInTheDocument();
  });

  it("opens quick actions from the visible button without popping", () => {
    const { onPostClick } = setup();

    fireEvent.click(screen.getByRole("button", {
      name: "more actions for @user1",
    }));

    expect(screen.getByTestId("quick-action-menu")).toBeInTheDocument();
    expect(postNode(1)).toHaveAttribute("data-popping", "false");
    expect(onPostClick).not.toHaveBeenCalled();
  });

  it("opens the centre menu and closes it on an outside click", () => {
    const { onQuickAction } = setup({
      selectedPost: makePost({ id: 77, text: "Centre post" }),
    });

    fireEvent.contextMenu(screen.getByTitle("Centre post"), {
      clientX: 5, clientY: 6,
    });

    expect(screen.getByTestId("quick-action-menu")).toBeInTheDocument();

    fireEvent.pointerDown(document.body);

    expect(screen.queryByTestId("quick-action-menu")).not.toBeInTheDocument();
    expect(onQuickAction).not.toHaveBeenCalled();
  });
});

describe("Constellation — floating and popping", () => {
  it("updates transforms on animation frames without remounting posts", () => {
    setup();

    const node = postNode(1);
    const before = node.style.transform;

    runFrame(0);
    runFrame(16);

    expect(postNode(1)).toBe(node);
    expect(node.style.transform).not.toBe(before);
  });

  it("pops locally, plays an exit and replaces from the buffered posts", () => {
    const { onQuickAction, onPostClick, onPaginate } = setup({
      dimensions: { w: 400, h: 400 },
      posts: makePosts(8),
    });

    const survivor = postNode(2);
    const previousPosition = survivor.style.transform;

    expect(screen.queryByTitle("Post number 6")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "pop post by @user1" }));

    expect(postNode(1)).toHaveAttribute("data-popping", "true");
    expect(onPostClick).not.toHaveBeenCalled();
    expect(onQuickAction).not.toHaveBeenCalled();

    advance(219);
    expect(screen.getByTitle("Post number 1")).toBeInTheDocument();

    advance(1);

    expect(screen.queryByTitle("Post number 1")).not.toBeInTheDocument();
    expect(screen.getByTitle("Post number 6")).toBeInTheDocument();
    expect(postNode(2)).toBe(survivor);
    expect(survivor.style.transform).toBe(previousPosition);
    expect(onPaginate).not.toHaveBeenCalled();

    const entry = postNode(6).style.transform;
    expect(entry).toContain("translate3d");

    runFrame(0);
    runFrame(16);

    expect(postNode(6).style.transform).not.toBe(entry);
  });

  it("requests a fresh page once when the buffer runs out", () => {
    const { onPaginate, update } = setup();

    fireEvent.click(screen.getByRole("button", { name: "pop post by @user1" }));
    advance(220);

    expect(onPaginate).toHaveBeenCalledTimes(1);

    update({ loadingPosts: true });
    update({ posts: makePosts(5), loadingPosts: false });

    expect(screen.getByTitle("Post number 3")).toBeInTheDocument();
    expect(onPaginate).toHaveBeenCalledTimes(1);
  });

  it("does not repeatedly fetch an exhausted or duplicate page", () => {
    const { onPaginate, update } = setup();

    fireEvent.click(screen.getByRole("button", { name: "pop post by @user1" }));
    advance(220);

    update({ loadingPosts: true });
    update({ loadingPosts: false, posts: makePosts(2) });
    advance(2000);

    expect(onPaginate).toHaveBeenCalledTimes(1);
    expect(screen.queryByTitle("Post number 1")).not.toBeInTheDocument();
  });

  it("does not issue a competing request during loading", () => {
    const { onPaginate, update } = setup({ loadingPosts: true });

    expect(screen.getByText("Loading posts...")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "pop post by @user1" }));
    advance(220);

    expect(screen.queryByTitle("Post number 1")).not.toBeInTheDocument();
    expect(onPaginate).not.toHaveBeenCalled();

    update({ loadingPosts: false, posts: makePosts(20) });

    expect(onPaginate).not.toHaveBeenCalled();
    expect(screen.getByTitle("Post number 3")).toBeInTheDocument();
  });

  it("handles concurrent pops and ignores repeated Delete", () => {
    const { onPaginate } = setup({
      dimensions: { w: 400, h: 400 },
      posts: makePosts(8),
    });

    const first = screen.getByTitle("Post number 1");

    fireEvent.keyDown(first, { key: "Delete" });
    fireEvent.keyDown(first, { key: "Delete", repeat: true });
    fireEvent.keyDown(screen.getByTitle("Post number 2"), { key: "Delete" });

    advance(220);

    expect(screen.queryByTitle("Post number 1")).not.toBeInTheDocument();
    expect(screen.queryByTitle("Post number 2")).not.toBeInTheDocument();
    expect(screen.getByTitle("Post number 6")).toBeInTheDocument();
    expect(screen.getByTitle("Post number 7")).toBeInTheDocument();
    expect(onPaginate).not.toHaveBeenCalled();
  });

  it("removes a popped post's tooltip", () => {
    setup();

    fireEvent.mouseEnter(screen.getByTitle("Post number 1"));
    expect(screen.getByTestId("post-tooltip")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "pop post by @user1" }));

    expect(screen.queryByTestId("post-tooltip")).not.toBeInTheDocument();
  });

  it("does not carry dismissals into a different topic", () => {
    const { update } = setup();

    fireEvent.click(screen.getByRole("button", { name: "pop post by @user1" }));
    advance(220);

    expect(screen.queryByTitle("Post number 1")).not.toBeInTheDocument();

    update({ selectedTopic: tech });

    expect(screen.getByTitle("Post number 1")).toBeInTheDocument();
  });

  it("cleans up a pending pop when navigation unmounts the field", () => {
    const { unmount, onPaginate } = setup();

    fireEvent.click(screen.getByRole("button", { name: "pop post by @user1" }));

    unmount();
    advance(1000);

    expect(onPaginate).not.toHaveBeenCalled();
    expect(frames.size).toBe(0);
    expect(motionListeners.size).toBe(0);
  });

  it("keeps warning text and covered media in the floating field", () => {
    setup({
      posts: [
        makePost({
          text: "content warning: TV SPOILERS",
          content_warning: "TV SPOILERS",
          image_url: null,
          image_urls: [],
          video_url: null,
          audio_url: null,
        }),
      ],
    });

    const group = screen.getByRole("group", { name: "post bubbles" });
    const bubble = within(group).getByTitle("content warning: TV SPOILERS");

    expect(bubble).toHaveTextContent("content warning: TV SPOILERS");
    expect(group.querySelector("video, audio")).toBeNull();
    expect(within(group).queryByTestId("image-bubble")).not.toBeInTheDocument();

    fireEvent.mouseEnter(bubble);

    expect(screen.getByTestId("post-tooltip"))
      .toHaveTextContent("content warning: TV SPOILERS");
  });

  it("provides 44px targets for both visible actions", () => {
    setup();

    const pop = screen.getByRole("button", {
      name: "pop post by @user1",
    });

    const more = screen.getByRole("button", {
      name: "more actions for @user1",
    });

    expect(pop).toHaveTextContent("×");
    expect(pop).toHaveAttribute("title", "Pop bubble");
    expect(more).toHaveTextContent("•••");

    for (const button of [pop, more]) {
      expect(button).toHaveClass("bubble-rim-action");
      expect(button.querySelector("span")).toHaveAttribute("aria-hidden", "true");
    }

    expect(css).toMatch(
      /\.bubble-rim-action\s*\{[^}]*min-width:\s*44px/,
    );

    expect(css).toMatch(
      /\.bubble-rim-action\s*\{[^}]*min-height:\s*44px/,
    );
  });
});

describe("Constellation — post geometry", () => {
  it.each([
    [1000, 800, 148],
    [390, 844, 128],
  ] as const)("uses the intended diameter at %i × %i", (w, h, diameter) => {
    setViewport(w, h);
    setup({ dimensions: { w, h } });

    const node = postNode(1);
    const button = screen.getByTitle("Post number 1");

    expect(node.style.getPropertyValue("--bubble-diameter"))
      .toBe(`${diameter}px`);

    expect(node).toHaveAttribute("data-media", "false");
    expect(node).toHaveAttribute("data-media-type", "text");

    expect(button.parentElement?.parentElement)
      .toHaveClass("bubble-orbit-art");

    expect(button.querySelector(".bubble-text-content > img"))
      .toBeInTheDocument();

    expect(button.querySelector(".bubble-text-content > .bubble-text-caption"))
      .toHaveTextContent("Post number 1");

    expect(css).toMatch(
      /\.floating-post \.bubble-orbit-art > div\s*\{[^}]*width:\s*100% !important/,
    );

    expect(css).toMatch(
      /\.floating-post \.bubble-orbit-art > div\s*\{[^}]*height:\s*100% !important/,
    );

    expect(css).toMatch(
      /\.floating-post \.bubble-orbit-art > div > button\s*\{[^}]*width:\s*100% !important/,
    );

    expect(css).toMatch(
      /\.floating-post \.bubble-orbit-art > div > button\s*\{[^}]*height:\s*100% !important/,
    );
  });

  it("uses whole-word captions and limits their painted height to three lines", () => {
    const text = "bubble posting photography ".repeat(8).trim();

    setup({ posts: [makePost({ text })] });

    const button = screen.getByTitle(text);
    const caption = button.querySelector(".bubble-text-caption")!;

    expect(caption.textContent).toMatch(
      /^(?:bubble|posting|photography)(?: (?:bubble|posting|photography))*…$/,
    );

    expect(button).toHaveAttribute("title", text);

    expect(css).toMatch(
      /\.bubble-text-caption\s*\{[^}]*-webkit-line-clamp:\s*3/,
    );

    expect(css).toMatch(
      /\.bubble-text-caption\s*\{[^}]*word-break:\s*normal/,
    );

    expect(css).toMatch(
      /\.bubble-text-caption\s*\{[^}]*overflow-wrap:\s*normal/,
    );
  });

  it("keeps genuine media in its dedicated artwork", () => {
    setup({
      posts: [
        makePost({ id: 1, text: "Image", image_url: IMG }),
        makePost({
          id: 2,
          text: "Video",
          video_url: "https://cdn.example.com/video.mp4",
        }),
        makePost({
          id: 3,
          text: "Audio",
          audio_url: "https://cdn.example.com/audio.mp3",
        }),
      ],
    });

    expect(screen.getByTestId("image-bubble").closest(".floating-post"))
      .toHaveAttribute("data-media-type", "image");

    expect(screen.getByTestId("video-bubble").closest(".floating-post"))
      .toHaveAttribute("data-media-type", "video");

    expect(screen.getByTestId("audio-bubble").closest(".floating-post"))
      .toHaveAttribute("data-media-type", "audio");

    expect(screen.getByTestId("tv-antennae")).toBeInTheDocument();
    expect(screen.getByTestId("radio-antenna")).toBeInTheDocument();
  });

  it("places the stationary and moving layers in the same grid row", () => {
    const { container } = setup();

    const orbit = container.querySelector(".bubble-orbit-field")!;
    const posts = screen.getByRole("group", { name: "post bubbles" });

    expect(orbit.parentElement).toBe(posts.parentElement);

    expect(css).toMatch(
      /\.bubble-constellation > \.bubble-orbit-field,\s*\.rs-bubbles \.bubble-constellation > \.floating-post-field\s*\{[^}]*grid-row:\s*1/,
    );
  });

  it("avoids a measured centre and controls during placement and motion", () => {
    const original = HTMLElement.prototype.getBoundingClientRect;

    const rect = (
      left: number,
      top: number,
      width: number,
      height: number,
    ): DOMRect => ({
      left,
      top,
      width,
      height,
      right: left + width,
      bottom: top + height,
      x: left,
      y: top,
      toJSON: () => ({}),
    } as DOMRect);

    jest.spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockImplementation(function (this: HTMLElement) {
        if (this.matches(".floating-post-field")) {
          return rect(0, 0, 976, 800);
        }

        if (this.matches(".bubble-center-art > div:last-child")) {
          return rect(411, 220, 154, 154);
        }

        if (this.matches(".bubble-orbit-field button")) {
          const x = this.title === "Back"
            ? 60
            : this.title === "More" ? 420 : 240;

          return rect(x, 20, 84, 84);
        }

        return original.call(this);
      });

    setup({ posts: makePosts(12) });

    function assertClearance() {
      const circles = Array.from({ length: 12 }, (_, i) =>
        circleFor(postNode(i + 1)),
      );

      const obstacles = [
        { x: 488, y: 297, r: 77 },
        { x: 102, y: 62, r: 42 },
        { x: 282, y: 62, r: 42 },
        { x: 462, y: 62, r: 42 },
      ];

      for (let i = 0; i < circles.length; i++) {
        const a = circles[i];

        for (const b of [...obstacles, ...circles.slice(i + 1)]) {
          expect(Math.hypot(a.x - b.x, a.y - b.y))
            .toBeGreaterThanOrEqual(a.r + b.r - 0.02);
        }
      }
    }

    assertClearance();

    for (let i = 0; i < 45; i++) {
      runFrame(i * 33);
    }

    assertClearance();

    setReducedMotion(true);
    assertClearance();
  });
});

describe("Constellation — pointer gestures", () => {
  function pointer(
    element: HTMLElement,
    name: string,
    values: Record<string, unknown> = {},
  ) {
    const event = new Event(name, { bubbles: true, cancelable: true });

    Object.assign(event, {
      pointerId: 7,
      pointerType: "touch",
      isPrimary: true,
      button: 0,
      clientX: 50,
      clientY: 50,
      ...values,
    });

    fireEvent(element, event);
  }

  it("opens on a short tap without popping", () => {
    const { onPostClick } = setup();
    const button = screen.getByTitle("Post number 1");

    pointer(button, "pointerdown");
    advance(150);
    pointer(button, "pointerup");
    fireEvent.click(button);
    advance(700);

    expect(onPostClick).toHaveBeenCalledTimes(1);
    expect(screen.getByTitle("Post number 1")).toBeInTheDocument();
  });

  it("pops on a long press and suppresses its following click", () => {
    const { onPostClick } = setup();
    const button = screen.getByTitle("Post number 1");

    pointer(button, "pointerdown");
    advance(600);

    expect(postNode(1)).toHaveAttribute("data-popping", "true");

    pointer(button, "pointerup");
    fireEvent.click(button);

    expect(onPostClick).not.toHaveBeenCalled();

    advance(220);
    expect(screen.queryByTitle("Post number 1")).not.toBeInTheDocument();
  });

  it.each(["pointercancel", "pointerleave", "pointerup"])(
    "cancels the long press on %s",
    (event) => {
      setup();
      const button = screen.getByTitle("Post number 1");

      pointer(button, "pointerdown");
      advance(100);
      pointer(button, event);
      advance(900);

      expect(screen.getByTitle("Post number 1")).toBeInTheDocument();
    },
  );

  it("cancels a long press when the pointer moves to scroll", () => {
    setup();

    const button = screen.getByTitle("Post number 1");

    pointer(button, "pointerdown");
    pointer(button, "pointermove", { clientY: 100 });
    advance(900);

    expect(postNode(1)).toHaveAttribute("data-popping", "false");
  });

  it("does not convert a right-click into a pop", () => {
    setup();

    const button = screen.getByTitle("Post number 1");

    pointer(button, "pointerdown", { button: 2, pointerType: "mouse" });
    fireEvent.contextMenu(button);
    advance(900);

    expect(screen.getByTitle("Post number 1")).toBeInTheDocument();
    expect(screen.getByTestId("quick-action-menu")).toBeInTheDocument();
    expect(postNode(1)).toHaveAttribute("data-popping", "false");
  });
});

describe("Constellation — keyboard and reduced motion", () => {
  it("uses a focusable native button for opening a post", () => {
    const { onPostClick } = setup();

    const button = screen.getByTitle("Post number 1");

    act(() => button.focus());

    expect(button).toHaveFocus();
    expect(button.tagName).toBe("BUTTON");
    expect(button.tabIndex).toBe(0);

    fireEvent.keyDown(button, { key: "Enter" });
    fireEvent.click(button, { detail: 0 });
    fireEvent.keyUp(button, { key: "Enter" });

    expect(onPostClick).toHaveBeenCalledTimes(1);
    expect(screen.getByTitle("Post number 1")).toBeInTheDocument();
  });

  it("Delete pops and hands keyboard focus to a surviving bubble", () => {
    const { onPostClick } = setup();
    const button = screen.getByTitle("Post number 1");

    act(() => button.focus());

    fireEvent.keyDown(button, { key: "Delete" });

    expect(postNode(1)).toHaveAttribute("data-popping", "true");

    advance(220);

    expect(screen.queryByTitle("Post number 1")).not.toBeInTheDocument();
    expect(screen.getByTitle("Post number 2")).toHaveFocus();
    expect(onPostClick).not.toHaveBeenCalled();
  });

  it("keeps focused bubbles stationary while other posts drift", () => {
    setup();

    const button = screen.getByTitle("Post number 1");
    act(() => button.focus());

    const before = postNode(1).style.transform;
    const other = postNode(2).style.transform;

    runFrame(0);
    runFrame(16);
    runFrame(32);

    expect(postNode(1).style.transform).toBe(before);
    expect(postNode(2).style.transform).not.toBe(other);
  });

  it("starts without animation when reduced motion is requested", () => {
    reduced = true;
    setup();

    const before = postNode(1).style.transform;

    expect(frames.size).toBe(0);
    expect(postNode(1)).toHaveAttribute("data-reduced", "true");

    runFrame(100);
    runFrame(200);

    expect(postNode(1).style.transform).toBe(before);
    expect(postNode(2).style.transform).not.toBe(before);
  });

  it("uses a fade and still replaces posts with reduced motion", () => {
    reduced = true;

    setup({
      dimensions: { w: 400, h: 400 },
      posts: makePosts(7),
    });

    fireEvent.click(screen.getByRole("button", { name: "pop post by @user1" }));

    expect(postNode(1)).toHaveAttribute("data-popping", "true");

    advance(220);

    expect(screen.queryByTitle("Post number 1")).not.toBeInTheDocument();
    expect(screen.getByTitle("Post number 6")).toBeInTheDocument();
    expect(frames.size).toBe(0);

    expect(css).toMatch(
      /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*animation:\s*floating-post-fade/,
    );

    expect(css).toMatch(
      /@media\s*\(prefers-reduced-motion:\s*reduce\)[\s\S]*::after\s*\{[^}]*content:\s*none/,
    );
  });

  it("reacts to motion preference changes without remounting posts", () => {
    setup();

    const first = postNode(1);

    expect(frames.size).toBe(1);

    setReducedMotion(true);

    expect(frames.size).toBe(0);
    expect(postNode(1)).toBe(first);

    setReducedMotion(false);

    expect(frames.size).toBe(1);
    expect(postNode(1)).toBe(first);
  });

  it("pauses when hidden and resumes without integrating hidden time", () => {
    setup();

    runFrame(0);
    runFrame(16);

    const before = postNode(1).style.transform;

    setHidden(true);

    expect(frames.size).toBe(0);

    runFrame(30_000);
    expect(postNode(1).style.transform).toBe(before);

    setHidden(false);
    expect(frames.size).toBe(1);

    runFrame(30_016);
    expect(postNode(1).style.transform).toBe(before);

    runFrame(30_032);
    expect(postNode(1).style.transform).not.toBe(before);
  });
});
