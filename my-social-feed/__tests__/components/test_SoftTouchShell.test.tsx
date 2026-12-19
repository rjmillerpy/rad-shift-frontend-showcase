import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import FloatingButtons from "@/components/FloatingButtons";
import { SoftTouchProvider } from "@/lib/softtouch/useSoftTouch";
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

describe("Soft Touch navigation", () => {
  it("recesses the selected key while its cap stays raised", async () => {
    await act(async () => {
      render(<FloatingButtons />);
    });

    const search = screen.getByRole("button", { name: "Search" });

    expect(search).toHaveAttribute("aria-current", "page");
    expect(search).toHaveAttribute("aria-pressed", "true");
    expect(search).toHaveClass("is-down");
    expect(search.querySelector(".icon-cap")).toHaveAttribute("data-role", "key");
    expect(search.querySelector(".icon-cap")).not.toHaveClass("is-down");

    expect(screen.getByRole("button", { name: "Home" }))
      .not.toHaveClass("is-down");
  });

  it("selects the active mode and opens the mode picker", async () => {
    mockPathname = "/walnut-does-not-exist";

    const { rerender } = render(<FloatingButtons />);

    await screen.findByRole("link", {
      name: "Notifications, 3 unread",
    });

    expect(screen.getByRole("button", { name: "Modes" }))
      .not.toHaveClass("is-down");

    mockPathname = "/newspaper";
    rerender(<FloatingButtons />);

    const modes = screen.getByRole("button", { name: "Modes" });

    expect(modes).toHaveClass("is-down");
    fireEvent.click(modes);

    expect(screen.getByRole("group", { name: "Feed modes" }))
      .toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Bubbles" }));

    expect(mockPush).toHaveBeenCalledWith("/bubbles");
  });

  it("keeps the live notification name on the original link", async () => {
    render(<FloatingButtons />);

    const notifications = await screen.findByRole("link", {
      name: "Notifications, 3 unread",
    });

    expect(notifications).toHaveAttribute("href", "/notifications");
    expect(notifications.querySelector(".icon-cap")).toBeInTheDocument();
    expect(notifications.querySelector(".led")).toBeInTheDocument();

    mockUnread = 0;

    await act(async () => {
      mockLive?.({ type: "notification", kind: "like" });
    });

    expect(screen.getByRole("link", { name: "Notifications" }))
      .toBe(notifications);

    expect(notifications.querySelector(".led")).toBeNull();
    expect(notifications.querySelector(".icon-cap")).toBeInTheDocument();
  });

  it("selects message navigation without duplicating controls", async () => {
    mockPathname = "/messages";

    await act(async () => {
      render(<FloatingButtons />);
    });

    const messages = screen.getByRole("link", { name: "Messages" });

    expect(messages).toHaveAttribute("href", "/messages");
    expect(messages).toHaveAttribute("aria-current", "page");
    expect(messages).toHaveClass("is-down");
    expect(messages.querySelector(".icon-cap")).not.toHaveClass("is-down");

    expect(screen.getAllByRole("link", { name: "Messages" })).toHaveLength(1);

    expect(screen.queryByRole("button", { name: "Messages" }))
      .not.toBeInTheDocument();
  });

  it("renders the network keys directly in the navigation layout", async () => {
    await act(async () => {
      render(<FloatingButtons />);
    });

    const nav = screen.getByRole("navigation", {
      name: "Main navigation",
    });

    const messages = screen.getByRole("link", { name: "Messages" });
    const groups = screen.getByRole("link", { name: "Group chats" });

    const notifications = screen.getByRole("link", {
      name: "Notifications, 3 unread",
    });

    expect(messages.parentElement).toBe(nav);
    expect(groups.parentElement).toBe(nav);
    expect(notifications.parentElement).toBe(nav);

    expect(messages).toHaveAttribute("data-shell-item", "messages");
    expect(groups).toHaveAttribute("data-shell-item", "groups");
    expect(notifications).toHaveAttribute("data-shell-item", "notifications");

    for (const link of [messages, groups, notifications]) {
      expect(link).toHaveClass("surface", "key", "navkey", "st-shell-key");
      expect(link.querySelectorAll(".icon-cap")).toHaveLength(1);
      expect(link.querySelectorAll(".st-shell-caption")).toHaveLength(1);
    }

    expect(nav.querySelectorAll('[data-shell-item="messages"]')).toHaveLength(1);
    expect(nav.querySelectorAll('[data-shell-item="groups"]')).toHaveLength(1);
    expect(nav.querySelectorAll('[data-shell-item="notifications"]'))
      .toHaveLength(1);
  });

  it("keeps the selected network key current through live updates", async () => {
    mockPathname = "/notifications";

    render(<FloatingButtons />);

    const notifications = await screen.findByRole("link", {
      name: "Notifications, 3 unread",
    });

    expect(notifications).toHaveClass("is-down");
    expect(notifications).toHaveAttribute("aria-current", "page");

    mockUnread = 8;

    await act(async () => {
      mockLive?.({ type: "notification", kind: "like" });
    });

    expect(screen.getByRole("link", {
      name: "Notifications, 8 unread",
    })).toBe(notifications);

    expect(notifications).toHaveClass("is-down");
    expect(notifications).toHaveAttribute("aria-current", "page");

    expect(notifications.querySelector(".icon-cap"))
      .not.toHaveClass("is-down");

    expect(notifications.querySelectorAll(".led")).toHaveLength(1);
  });

  it("retains the topOnly and hideProfilePic combination", () => {
    const { container } = render(<FloatingButtons topOnly hideProfilePic />);

    expect(container).toBeEmptyDOMElement();
    expect(mockApi.get).not.toHaveBeenCalled();
    expect(mockLive).toBeUndefined();
  });

  it("keeps the original topOnly controls and omits the tab bar", async () => {
    const { container } = render(<FloatingButtons topOnly />);

    expect(await screen.findByRole("link", {
      name: "Notifications, 3 unread",
    })).toBeInTheDocument();

    expect(screen.getByAltText("Your profile")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Messages" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Group chats" })).toBeInTheDocument();

    expect(container.querySelector(".st-tab-base")).toBeNull();

    for (const name of ["Search", "New post", "Settings", "Modes", "Home"]) {
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument();
    }
  });

  it("does not mount or fetch network controls when signed out", () => {
    mockToken = null;

    render(<FloatingButtons />);

    expect(screen.getByRole("link", { name: "Log in" }))
      .toHaveAttribute("href", "/login");

    expect(screen.queryByRole("link", { name: /^Messages/ }))
      .not.toBeInTheDocument();

    expect(screen.queryByRole("link", { name: /^Group chats/ }))
      .not.toBeInTheDocument();

    expect(screen.queryByRole("link", { name: /^Notifications/ }))
      .not.toBeInTheDocument();

    expect(mockApi.get).not.toHaveBeenCalled();
    expect(mockLive).toBeUndefined();
  });

  it("does not mount network controls when the profile is hidden", () => {
    render(<FloatingButtons hideProfilePic />);

    expect(screen.getByRole("button", { name: "Search" }))
      .toBeInTheDocument();

    expect(screen.queryByRole("link", { name: /^Messages/ }))
      .not.toBeInTheDocument();

    expect(screen.queryByRole("link", { name: /^Group chats/ }))
      .not.toBeInTheDocument();

    expect(screen.queryByRole("link", { name: /^Notifications/ }))
      .not.toBeInTheDocument();

    expect(mockApi.get).not.toHaveBeenCalled();
    expect(mockLive).toBeUndefined();
  });

  it("does not mount the shell or request counts inside Amble", () => {
    mockInsideAmble = true;

    const { container } = render(<FloatingButtons />);

    expect(container).toBeEmptyDOMElement();
    expect(mockApi.get).not.toHaveBeenCalled();
    expect(mockLive).toBeUndefined();
  });

  it("provides both appearance switchers and restores focus on Escape", async () => {
    await act(async () => {
      render(
        <SoftTouchProvider>
          <FloatingButtons feedSettingsPath="/settings/bubbles" />
        </SoftTouchProvider>,
      );
    });

    const trigger = screen.getByTestId("settings-gear-btn");

    fireEvent.click(trigger);

    expect(screen.getByRole("button", { name: /^Material,/ }))
      .toBeInTheDocument();

    expect(screen.getByRole("button", { name: /^Colour theme,/ }))
      .toBeInTheDocument();

    fireEvent.keyDown(screen.getByRole("button", { name: "Close settings" }), {
      key: "Escape",
    });

    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });
});
