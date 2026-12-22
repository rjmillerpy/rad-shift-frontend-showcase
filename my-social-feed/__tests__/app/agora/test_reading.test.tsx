import React from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import AgoraPage from "@/app/agora/page";
import { ReadingSettingsProvider } from "@/hooks/useReadingSettings";
import api from "@/lib/api";

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
  },
}));

jest.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ token: null }),
}));

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn() }),
  usePathname: () => "/agora",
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

jest.mock("next/image", () => function MockImage({
  alt,
  src,
}: {
  alt: string;
  src: string;
}) {
  return React.createElement("img", { alt, src });
});

jest.mock("@/components/FloatingButtons", () => () => null);

const get = api.get as jest.Mock;

function page(start: number, count: number, hasMore = true) {
  return {
    data: {
      posts: Array.from({ length: count }, (_, index) => ({
        id: start + index,
        text: `My Post ${start + index}`,
        username: "RiverBend",
        likes: 5,
        reposts: 2,
        shares: 0,
        saves: 0,
        laughs: 1,
        replies_count: 4,
        unix_timestamp: 1700000000,
      })),
      has_more: hasMore,
    },
  };
}

function renderForum(stopAfter: number = 20) {
  localStorage.setItem(
    "radshift.reading-settings.v1",
    JSON.stringify({
      stop_after: stopAfter,
      reading_view: false,
    }),
  );

  return render(
    <ReadingSettingsProvider>
      <AgoraPage />
    </ReadingSettingsProvider>,
  );
}

beforeEach(() => {
  get.mockReset();
  localStorage.clear();
  sessionStorage.clear();
});

describe("Agora reading controls", () => {
  it("shows my algo and the tune link", async () => {
    get.mockResolvedValueOnce(page(1, 3, false));

    renderForum();

    await screen.findByText("My Post 1");

    expect(screen.getByRole("button", { name: "my algo" }))
      .toHaveAttribute("aria-pressed", "true");

    expect(screen.getByRole("link", { name: "tune" }))
      .toHaveAttribute("href", "/settings/algo");
  });

  it("hides numbers, reply counts and badges in reading view", async () => {
    const response = page(1, 1, false);

    Object.assign(response.data.posts[0]!, {
      automated: true,
    });

    get.mockResolvedValueOnce(response);

    const { container } = renderForum();

    await screen.findByText("My Post 1");

    expect(screen.getByText("4 replies")).toBeInTheDocument();
    expect(screen.getByText("[automated]")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("switch", {
      name: "reading view",
    }));

    expect(container.firstElementChild)
      .toHaveAttribute("data-reading-view", "on");

    expect(screen.queryByText("4 replies")).not.toBeInTheDocument();
    expect(screen.queryByText("[automated]")).not.toBeInTheDocument();

    expect(screen.queryByRole("columnheader", { name: "#" }))
      .not.toBeInTheDocument();

    expect(screen.queryByRole("columnheader", { name: "replies" }))
      .not.toBeInTheDocument();

    expect(screen.getByText("My Post 1")).toHaveClass("keep-case");
    expect(screen.getByText("RiverBend")).toHaveClass("keep-case");
  });

  it("stops at 15 and reveals five buffered posts", async () => {
    get.mockResolvedValueOnce(page(1, 20));

    renderForum(15);

    await screen.findByText("ok that's 15");

    expect(screen.getAllByTestId(/^post-row-/)).toHaveLength(15);
    expect(screen.queryByTestId("post-row-16")).not.toBeInTheDocument();
    expect(screen.queryByTestId("next-page")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "5 more" }));

    await screen.findByText("ok that's 20");

    expect(screen.getAllByTestId(/^post-row-/)).toHaveLength(20);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it("reveals five more across a page boundary", async () => {
    get
      .mockResolvedValueOnce(page(1, 20))
      .mockResolvedValueOnce(page(21, 20));

    renderForum();

    await screen.findByText("ok that's 20");

    fireEvent.click(screen.getByRole("button", { name: "5 more" }));

    await screen.findByText("ok that's 25");

    expect(screen.getAllByTestId(/^post-row-/)).toHaveLength(25);
    expect(screen.queryByTestId("post-row-26")).not.toBeInTheDocument();

    expect(get).toHaveBeenLastCalledWith("/posts/algo", {
      params: { offset: 20, limit: 20 },
    });
  });

  it("stops at 30 across two forum pages", async () => {
    get
      .mockResolvedValueOnce(page(1, 20))
      .mockResolvedValueOnce(page(21, 20));

    renderForum(30);

    await screen.findByText("My Post 1");

    fireEvent.click(screen.getByTestId("next-page"));

    await screen.findByText("ok that's 30");

    expect(screen.getByTestId("post-row-30")).toBeInTheDocument();
    expect(screen.queryByTestId("post-row-31")).not.toBeInTheDocument();
  });

  it("retains normal paging for no limit", async () => {
    get
      .mockResolvedValueOnce(page(1, 20))
      .mockResolvedValueOnce(page(21, 20, false));

    renderForum(0);

    await screen.findByText("My Post 1");

    expect(screen.queryByText(/ok that's/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("next-page"));

    await screen.findByText("My Post 21");

    expect(screen.getAllByTestId(/^post-row-/)).toHaveLength(20);
    expect(screen.queryByText("My Post 1")).not.toBeInTheDocument();
    expect(screen.queryByText(/ok that's/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("prev-page"));

    await waitFor(() =>
      expect(screen.getByText("My Post 1")).toBeInTheDocument(),
    );

    expect(get).toHaveBeenCalledTimes(2);
  });
});
