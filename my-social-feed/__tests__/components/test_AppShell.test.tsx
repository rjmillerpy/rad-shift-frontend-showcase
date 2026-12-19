import React from "react";
import { renderToString } from "react-dom/server";
import { act, fireEvent, render, screen } from "@testing-library/react";
import FloatingButtons from "@/components/FloatingButtons";
import AppShell, { shellWanted } from "@/components/softtouch/AppShell";
import api from "@/lib/api";
import type { LiveEvent } from "@/lib/realtime";

const mockPush = jest.fn();
let mockPathname = "/search";
let mockUnread = 3;
let mockToken: string | null = "test-token";
let mockInsideAmble = false;
let mockLive: ((event: LiveEvent) => void) | undefined;

jest.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({ push: mockPush }),
}));

jest.mock("@/hooks/useAuth", () => ({
  useAuth: () => ({ token: mockToken }),
}));

jest.mock("@/hooks/useInsideAmble", () => ({
  useInsideAmble: () => mockInsideAmble,
}));

jest.mock("@/hooks/useLiveEvents", () => ({
  useLiveEvents: (_types: string[], fn: (event: LiveEvent) => void) => {
    mockLive = fn;
  },
}));

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
  },
}));

jest.mock("@/lib/softtouch/textures", () => ({
  installTextures: () => () => {},
}));

jest.mock("@/components/ComposerModal", () => ({
  __esModule: true,
  default: () => null,
}));

const mockApi = api as unknown as { get: jest.Mock };

beforeEach(() => {
  mockPathname = "/search";
  mockUnread = 3;
  mockToken = "test-token";
  mockInsideAmble = false;
  mockLive = undefined;
  mockPush.mockClear();
  mockApi.get.mockReset();

  mockApi.get.mockImplementation((url: string) => {
    switch (url) {
      case "/profile/me":
        return Promise.resolve({
          data: { profile_picture_url: null },
        });

      case "/notifications/unread":
        return Promise.resolve({
          data: { unread: mockUnread },
        });

      case "/dm/conversations":
        return Promise.resolve({
          data: { conversations: [] },
        });

      case "/groups":
        return Promise.resolve({
          data: { chats: [], invitations: [] },
        });

      default:
        return Promise.reject(new Error(`Unexpected GET ${url}`));
    }
  });

  localStorage.clear();
});

afterEach(() => {
  document.querySelectorAll(
    "#softtouch-material,link[data-softtouch-pending]",
  ).forEach((element) => element.remove());
});

describe("the app-wide shell", () => {
  it("appears on a page that has no shell of its own", async () => {
    mockPathname = "/trends";
    await act(async () => {
      render(<AppShell />);
    });
    expect(screen.getAllByRole("navigation", { name: "Main navigation" })).toHaveLength(1);
  });

  it("reserves the shell's space in the server's HTML, and only where a shell will come", () => {
    mockPathname = "/trends";
    expect(renderToString(<AppShell />)).toContain("data-shell-space");
    mockPathname = "/login";
    expect(renderToString(<AppShell />)).toBe("");
  });

  it("steps aside for a page's own shell, so there is only ever one", async () => {
    mockPathname = "/profile";
    await act(async () => {
      render(
        <>
          <FloatingButtons hideComposer />
          <AppShell />
        </>,
      );
    });
    expect(screen.getAllByRole("navigation", { name: "Main navigation" })).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "New post" })).not.toBeInTheDocument();
  });

  it("comes back when the page's own shell goes away", async () => {
    mockPathname = "/trends";
    const view = render(<><FloatingButtons /><AppShell /></>);
    await act(async () => {
      view.rerender(<AppShell />);
    });
    expect(screen.getAllByRole("navigation", { name: "Main navigation" })).toHaveLength(1);
  });

  it.each(["/amble", "/login", "/signup", "/verify", "/ledger", "/design", "/widgets/7/sandbox"])(
    "keeps %s bare",
    (path) => expect(shellWanted(path)).toBe(false),
  );

  it.each(["/", "/lame", "/trends", "/admin/users", "/post/4", "/widgets/7", "/ledgers"])(
    "puts the shell on %s",
    (path) => expect(shellWanted(path)).toBe(true),
  );
});

describe("the shell's search and post keys", () => {
  it("search opens the search page", async () => {
    mockPathname = "/lame";
    await act(async () => {
      render(<FloatingButtons />);
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(mockPush).toHaveBeenCalledWith("/search");
  });

  it("post hands off to the page's own composer when the page has one", async () => {
    mockPathname = "/lame";
    const compose = jest.fn();
    await act(async () => {
      render(<FloatingButtons onCompose={compose} />);
    });
    fireEvent.click(screen.getByRole("button", { name: "New post" }));
    expect(compose).toHaveBeenCalledTimes(1);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("offers no post key to someone signed out", async () => {
    mockToken = null;
    await act(async () => {
      render(<FloatingButtons />);
    });
    expect(screen.queryByRole("button", { name: "New post" })).not.toBeInTheDocument();
  });
});
