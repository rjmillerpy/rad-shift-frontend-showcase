import React from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import {
  FeedSettings,
  ReadingViewSwitch,
  StoppingPoint,
} from "@/components/feedMode/ReadingControls";
import ModeShell, {
  type ModeTheme,
} from "@/components/feedMode/ModeShell";
import { ReadingSettingsProvider } from "@/hooks/useReadingSettings";
import type { Feed } from "@/hooks/useFeed";

jest.mock("motion/react", () => ({
  ...jest.requireActual("motion/react"),
  useReducedMotion: () => true,
}));

jest.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ token: null }),
}));

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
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

const mockTrackMoment = jest.fn();
jest.mock("@/lib/readingMoments", () => ({
  trackMoment: (moment: string) => mockTrackMoment(moment),
  flushMoments: jest.fn(),
}));

jest.mock("@/components/feedMode/SavedForLaterCard", () => () => null);

const theme: ModeTheme = {
  background: "#fff",
  text: "#000",
  muted: "#666",
  border: "#ccc",
  activeBackground: "#000",
  activeText: "#fff",
};

const feed: Feed = {
  posts: [],
  setPosts: jest.fn(),
  loading: false,
  hasMore: false,
  error: null,
  loadMore: jest.fn(),
};

beforeEach(() => {
  localStorage.clear();
  mockTrackMoment.mockClear();
});

describe("StoppingPoint", () => {
  it("appears immediately without a transform with reduced motion", () => {
    render(<StoppingPoint count={20} onMore={jest.fn()} />);

    const card = screen.getByRole("status");
    expect(card).toBeVisible();
    expect(card.style.transform).toBe("");
  });

  it("reports reaching it once, and what the reader chose there", () => {
    const onMore = jest.fn();
    render(<StoppingPoint count={20} onMore={onMore} />);
    expect(mockTrackMoment.mock.calls).toEqual([["stop_reached"]]);

    fireEvent.click(screen.getByRole("button", { name: "5 more" }));
    expect(onMore).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "leave" }));
    fireEvent.click(screen.getByRole("link", { name: "switch modes" }));
    expect(mockTrackMoment.mock.calls.slice(1)).toEqual([
      ["stop_more"], ["stop_left"], ["stop_left"],
    ]);
  });
});

describe("reading view", () => {
  it("uses a real switch and reflects its current state", async () => {
    render(
      <ReadingSettingsProvider>
        <ReadingViewSwitch />
      </ReadingSettingsProvider>,
    );

    const toggle = screen.getByRole("switch", {
      name: "reading view",
    });

    await waitFor(() => expect(toggle).toBeEnabled());

    expect(toggle).toHaveAttribute("aria-checked", "false");

    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute("aria-checked", "true");

    fireEvent.click(toggle);

    expect(toggle).toHaveAttribute("aria-checked", "false");
  });

  it("updates the shell root when reading view changes", async () => {
    const { container } = render(
      <ReadingSettingsProvider>
        <ModeShell
          title="mode"
          theme={theme}
          tab="algo"
          onTabChange={jest.fn()}
          feed={feed}
        >
          <div>posts</div>
        </ModeShell>
      </ReadingSettingsProvider>,
    );

    const toggle = screen.getByRole("switch", {
      name: "reading view",
    });

    await waitFor(() => expect(toggle).toBeEnabled());

    const root = container.querySelector(".rs-mode-frame");

    expect(root).not.toHaveAttribute("data-reading-view");

    fireEvent.click(toggle);

    expect(root).toHaveAttribute("data-reading-view", "on");

    fireEvent.click(toggle);

    expect(root).not.toHaveAttribute("data-reading-view");
  });
});

describe("feed settings", () => {
  it("offers the four set sizes with one current selection", async () => {
    render(
      <ReadingSettingsProvider>
        <FeedSettings />
      </ReadingSettingsProvider>,
    );

    expect(screen.getByRole("heading", { name: "feed" }))
      .toBeInTheDocument();

    expect(screen.getByText("when should we ask again?"))
      .toBeInTheDocument();

    const group = screen.getByRole("group", {
      name: "posts per set",
    });

    const options = within(group);

    await waitFor(() =>
      expect(options.getByRole("button", { name: "20" })).toBeEnabled(),
    );

    expect(options.getAllByRole("button")).toHaveLength(4);

    expect(options.getByRole("button", { name: "20" }))
      .toHaveAttribute("aria-pressed", "true");

    for (const name of ["15", "30", "no limit", "20"]) {
      fireEvent.click(options.getByRole("button", { name }));

      expect(options.getByRole("button", { name }))
        .toHaveAttribute("aria-pressed", "true");

      expect(options.getAllByRole("button", { pressed: true }))
        .toHaveLength(1);
    }
  });

  it("shares the switch state with the rest of the site", async () => {
    render(
      <ReadingSettingsProvider>
        <FeedSettings />
        <ReadingViewSwitch />
      </ReadingSettingsProvider>,
    );

    const switches = screen.getAllByRole("switch", {
      name: "reading view",
    });

    await waitFor(() => expect(switches[0]).toBeEnabled());

    fireEvent.click(switches[0]!);

    expect(switches[0]).toHaveAttribute("aria-checked", "true");
    expect(switches[1]).toHaveAttribute("aria-checked", "true");
  });
});
