/** Notification, message and group keys, counts, labels and live refresh. */
import React from "react";
import { act, render, screen } from "@testing-library/react";
import TopIcons from "@/components/notifications/TopIcons";
import api from "@/lib/api";
import type { LiveEvent } from "@/lib/realtime";

let mockPathname = "/";
let mockLive: ((event: LiveEvent) => void) | undefined;

jest.mock("next/navigation", () => ({
  usePathname: () => mockPathname,
}));

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn() },
}));

jest.mock("@/hooks/useLiveEvents", () => ({
  useLiveEvents: (_types: string[], fn: (event: LiveEvent) => void) => {
    mockLive = fn;
  },
}));

const mockApi = api as unknown as { get: jest.Mock };

function serve(unread: number, convUnread: number[]) {
  mockApi.get.mockImplementation((url: string) =>
    Promise.resolve(
      url === "/notifications/unread"
        ? { data: { unread } }
        : url === "/dm/conversations"
          ? {
              data: {
                conversations: convUnread.map((n, i) => ({
                  id: i,
                  unread: n,
                })),
              },
            }
          : { data: { chats: [], invitations: [] } },
    ),
  );
}

beforeEach(() => {
  jest.resetAllMocks();
  mockPathname = "/";
  mockLive = undefined;
});

test("shows unread counts in labels and badges", async () => {
  serve(3, [2, 0, 5]);

  await act(async () => {
    render(<TopIcons />);
  });

  const notifications = screen.getByRole("link", {
    name: "Notifications, 3 unread",
  });

  const messages = screen.getByRole("link", {
    name: "Messages, 2 unread",
  });

  expect(notifications).toHaveAttribute("href", "/notifications");
  expect(messages).toHaveAttribute("href", "/messages");

  expect(notifications).toHaveAttribute("title", "Notifications, 3 unread");
  expect(messages).toHaveAttribute("title", "Messages, 2 unread");

  expect(notifications.querySelector(".led.coral")).toHaveTextContent("3");
  expect(messages.querySelector(".led.coral")).toHaveTextContent("2");

  expect(notifications.querySelector(".st-shell-caption"))
    .toHaveTextContent("Notifications");

  expect(messages.querySelector(".st-shell-caption"))
    .toHaveTextContent("Messages");
});

test("no badge when there's nothing new", async () => {
  serve(0, []);

  await act(async () => {
    render(<TopIcons />);
  });

  expect(screen.getByRole("link", { name: "Notifications" }))
    .toBeInTheDocument();

  expect(screen.getByRole("link", { name: "Messages" }))
    .toHaveAttribute("href", "/messages");

  expect(screen.getByRole("link", { name: "Group chats" }))
    .toHaveAttribute("href", "/groups");

  for (const link of screen.getAllByRole("link")) {
    expect(link.querySelector(".led")).toBeNull();
  }
});

test("refreshes when a live event arrives", async () => {
  serve(0, []);

  await act(async () => {
    render(<TopIcons />);
  });

  const notifications = screen.getByRole("link", {
    name: "Notifications",
  });

  const messages = screen.getByRole("link", {
    name: "Messages",
  });

  serve(1, [1]);

  await act(async () => {
    mockLive?.({ type: "notification", kind: "like" });
  });

  expect(screen.getByRole("link", {
    name: "Notifications, 1 unread",
  })).toBe(notifications);

  expect(notifications.querySelector(".led")).toBeInTheDocument();
  expect(messages.querySelector(".led")).toBeNull();

  await act(async () => {
    mockLive?.({ type: "dm", conversation_id: 0 });
  });

  expect(screen.getByRole("link", {
    name: "Messages, 1 unread",
  })).toBe(messages);

  expect(messages.querySelector(".led")).toBeInTheDocument();
});

test("group chats: new messages and invitations count, muted ones don't", async () => {
  mockApi.get.mockImplementation((url: string) => Promise.resolve({
    data: url === "/groups"
      ? {
          chats: [
            { unread: 4, notify: "all" },
            { unread: 9, notify: "mentions" },
            { unread: 0, notify: "all" },
          ],
          invitations: [{}],
        }
      : {},
  }));

  await act(async () => {
    render(<TopIcons />);
  });

  const groups = screen.getByRole("link", {
    name: "Group chats, 2 with something new",
  });

  expect(groups).toHaveAttribute("href", "/groups");
  expect(groups).toHaveAttribute("title", "Group chats, 2 with something new");
  expect(groups.querySelector(".led.coral")).toHaveTextContent("2");

  mockApi.get.mockResolvedValue({
    data: { chats: [], invitations: [] },
  });

  await act(async () => {
    mockLive?.({ type: "group_read", chat_id: 1 });
  });

  expect(screen.getByRole("link", { name: "Group chats" })).toBe(groups);
  expect(groups.querySelector(".led")).toBeNull();
});

test("refreshes group invitations on a chat invitation notification", async () => {
  serve(0, []);

  await act(async () => {
    render(<TopIcons />);
  });

  mockApi.get.mockClear();

  mockApi.get.mockImplementation((url: string) => Promise.resolve({
    data: url === "/groups"
      ? { chats: [], invitations: [{}] }
      : { unread: 1 },
  }));

  await act(async () => {
    mockLive?.({ type: "notification", kind: "chat_invite" });
  });

  expect(mockApi.get).toHaveBeenCalledWith("/notifications/unread");
  expect(mockApi.get).toHaveBeenCalledWith("/groups");

  expect(screen.getByRole("link", {
    name: "Group chats, 1 with something new",
  })).toHaveAttribute("href", "/groups");

  expect(screen.getByRole("link", {
    name: "Notifications, 1 unread",
  })).toBeInTheDocument();
});

test("survives the API being down", async () => {
  mockApi.get.mockRejectedValue(new Error("down"));

  await act(async () => {
    render(<TopIcons />);
  });

  expect(screen.getByRole("link", { name: "Notifications" }))
    .toBeInTheDocument();

  expect(screen.getByRole("link", { name: "Messages" }))
    .toBeInTheDocument();

  expect(screen.getByRole("link", { name: "Group chats" }))
    .toBeInTheDocument();
});

test("keeps the previous unread count when a refresh fails", async () => {
  serve(3, [1]);

  await act(async () => {
    render(<TopIcons />);
  });

  mockApi.get.mockRejectedValue(new Error("down"));

  await act(async () => {
    mockLive?.({ type: "notification", kind: "like" });
    mockLive?.({ type: "dm", conversation_id: 0 });
  });

  expect(screen.getByRole("link", {
    name: "Notifications, 3 unread",
  })).toBeInTheDocument();

  expect(screen.getByRole("link", {
    name: "Messages, 1 unread",
  })).toBeInTheDocument();
});

test("keeps the full accessible count above 99", async () => {
  serve(127, []);

  await act(async () => {
    render(<TopIcons />);
  });

  const notifications = screen.getByRole("link", {
    name: "Notifications, 127 unread",
  });

  expect(notifications).toHaveAttribute("title", "Notifications, 127 unread");
  expect(notifications.querySelector(".st-unread-count"))
    .toHaveTextContent("99+");

  expect(notifications.querySelector(".led"))
    .toHaveAttribute("aria-hidden", "true");
});

test("renders exactly three native links with Soft Touch keys", async () => {
  serve(0, []);

  await act(async () => {
    render(<TopIcons />);
  });

  const links = screen.getAllByRole("link");

  expect(links).toHaveLength(3);
  expect(screen.queryAllByRole("button")).toHaveLength(0);

  for (const link of links) {
    expect(link.tagName).toBe("A");
    expect(link).toHaveClass("surface", "key", "st-shell-key", "navkey");
    expect(link).toHaveAttribute("data-role", "key");
    expect(link.querySelector(".icon-cap")).toBeInTheDocument();
    expect(link.querySelector(".icon-cap")).toHaveAttribute("data-role", "key");
    expect(link.querySelector(".icon-cap")).not.toHaveClass("is-down");
    expect(link.querySelector(".st-shell-caption")).toBeInTheDocument();
    expect(link.querySelector("button")).toBeNull();
  }
});

test.each([
  ["/messages", "Messages", "messages"],
  ["/messages/42", "Messages", "messages"],
  ["/groups", "Group chats", "groups"],
  ["/groups/42", "Group chats", "groups"],
  ["/notifications", "Notifications", "notifications"],
  ["/notifications/42", "Notifications", "notifications"],
])(
  "presses the selected key at %s and keeps its cap raised",
  async (pathname, name, item) => {
    mockPathname = pathname;
    serve(0, []);

    await act(async () => {
      render(<TopIcons />);
    });

    const selected = screen.getByRole("link", { name });

    expect(selected).toHaveAttribute("data-shell-item", item);
    expect(selected).toHaveAttribute("aria-current", "page");
    expect(selected).toHaveClass("is-down");

    expect(selected.querySelector(".icon-cap"))
      .toHaveAttribute("data-role", "key");

    expect(selected.querySelector(".icon-cap"))
      .not.toHaveClass("is-down");

    for (const link of screen.getAllByRole("link")) {
      if (link === selected) continue;

      expect(link).not.toHaveAttribute("aria-current");
      expect(link).not.toHaveClass("is-down");
    }
  },
);

test.each([
  "/",
  "/search",
  "/messages-archive",
  "/groups-other",
  "/notifications-settings",
])("does not select a network key at %s", async (pathname) => {
  mockPathname = pathname;
  serve(0, []);

  await act(async () => {
    render(<TopIcons />);
  });

  for (const link of screen.getAllByRole("link")) {
    expect(link).not.toHaveAttribute("aria-current");
    expect(link).not.toHaveClass("is-down");
  }
});

test("updates selection without remounting or refetching the links", async () => {
  mockPathname = "/messages";
  serve(3, [1]);

  const view = render(<TopIcons />);

  const messages = await screen.findByRole("link", {
    name: "Messages, 1 unread",
  });

  const notifications = await screen.findByRole("link", {
    name: "Notifications, 3 unread",
  });

  expect(messages).toHaveClass("is-down");
  expect(notifications).not.toHaveClass("is-down");

  mockApi.get.mockClear();
  mockPathname = "/notifications";

  view.rerender(<TopIcons />);

  expect(screen.getByRole("link", {
    name: "Messages, 1 unread",
  })).toBe(messages);

  expect(screen.getByRole("link", {
    name: "Notifications, 3 unread",
  })).toBe(notifications);

  expect(messages).not.toHaveClass("is-down");
  expect(messages).not.toHaveAttribute("aria-current");

  expect(notifications).toHaveClass("is-down");
  expect(notifications).toHaveAttribute("aria-current", "page");

  expect(notifications.querySelector(".icon-cap"))
    .not.toHaveClass("is-down");

  expect(notifications.querySelector(".led")).toBeInTheDocument();
  expect(mockApi.get).not.toHaveBeenCalled();
});

test("clears the LED without replacing the focused link", async () => {
  mockPathname = "/notifications";
  serve(3, []);

  await act(async () => {
    render(<TopIcons />);
  });

  const notifications = screen.getByRole("link", {
    name: "Notifications, 3 unread",
  });

  notifications.focus();

  expect(notifications).toHaveFocus();
  expect(notifications.querySelector(".led")).toBeInTheDocument();

  serve(0, []);

  await act(async () => {
    mockLive?.({ type: "notification", kind: "like" });
  });

  expect(screen.getByRole("link", { name: "Notifications" }))
    .toBe(notifications);

  expect(notifications).toHaveFocus();
  expect(notifications).toHaveClass("is-down");
  expect(notifications).toHaveAttribute("aria-current", "page");
  expect(notifications.querySelector(".led")).toBeNull();

  expect(notifications.querySelector(".icon-cap"))
    .not.toHaveClass("is-down");
});
