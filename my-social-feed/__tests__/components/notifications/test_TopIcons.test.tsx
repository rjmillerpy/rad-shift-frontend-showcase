/** The bell and messages icons: counts, labels, and live refresh. */
import React from "react";
import { act, render, screen } from "@testing-library/react";
import TopIcons from "@/components/notifications/TopIcons";
import api from "@/lib/api";
import type { LiveEvent } from "@/lib/realtime";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn() } }));
let live: ((e: LiveEvent) => void) | undefined;
jest.mock("@/hooks/useLiveEvents", () => ({
  useLiveEvents: (_types: string[], fn: (e: LiveEvent) => void) => {
    live = fn;
  },
}));
const mockApi = api as unknown as { get: jest.Mock };

function serve(unread: number, convUnread: number[]) {
  mockApi.get.mockImplementation((url: string) =>
    Promise.resolve(
      url === "/notifications/unread"
        ? { data: { unread } }
        : { data: { conversations: convUnread.map((n, i) => ({ id: i, unread: n })) } },
    ),
  );
}

beforeEach(() => jest.resetAllMocks());

test("shows unread counts in labels and badges", async () => {
  serve(3, [2, 0, 5]);
  await act(async () => { render(<TopIcons />); });
  expect(screen.getByRole("link", { name: "Notifications, 3 unread" })).toHaveAttribute("href", "/notifications");
  expect(screen.getByRole("link", { name: "Messages, 2 unread" })).toHaveAttribute("href", "/messages");
});

test("no badge when there's nothing new", async () => {
  serve(0, []);
  await act(async () => { render(<TopIcons />); });
  expect(screen.getByRole("link", { name: "Notifications" })).toBeInTheDocument();
});

test("refreshes when a live event arrives", async () => {
  serve(0, []);
  await act(async () => { render(<TopIcons />); });
  serve(1, [1]);
  await act(async () => { live?.({ type: "notification", kind: "like" }); });
  expect(screen.getByRole("link", { name: "Notifications, 1 unread" })).toBeInTheDocument();
  await act(async () => { live?.({ type: "dm", conversation_id: 0 }); });
  expect(screen.getByRole("link", { name: "Messages, 1 unread" })).toBeInTheDocument();
});

test("group chats: new messages and invitations count, muted ones don't", async () => {
  mockApi.get.mockImplementation((url: string) => Promise.resolve({
    data: url === "/groups"
      ? { chats: [{ unread: 4, notify: "all" }, { unread: 9, notify: "mentions" }, { unread: 0, notify: "all" }], invitations: [{}] }
      : {},
  }));
  await act(async () => { render(<TopIcons />); });
  expect(screen.getByRole("link", { name: "Group chats, 2 with something new" })).toHaveAttribute("href", "/groups");
  mockApi.get.mockResolvedValue({ data: { chats: [], invitations: [] } });
  await act(async () => { live?.({ type: "group_read", chat_id: 1 }); });
  expect(screen.getByRole("link", { name: "Group chats" })).toBeInTheDocument();
});

test("survives the API being down", async () => {
  mockApi.get.mockRejectedValue(new Error("down"));
  await act(async () => { render(<TopIcons />); });
  expect(screen.getByRole("link", { name: "Notifications" })).toBeInTheDocument();
});
