/** The notifications page: grouped lines, read on open, per-kind settings. */
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import NotificationsPage from "@/app/notifications/page";
import { ago } from "@/app/notifications/ago";
import api from "@/lib/api";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn() } }));
jest.mock("@/components/FloatingButtons", () => () => null);
jest.mock("@/hooks/useLiveEvents", () => ({ useLiveEvents: () => {} }));
const mockApi = api as unknown as { get: jest.Mock; post: jest.Mock; put: jest.Mock };

const now = Math.floor(Date.now() / 1000);

beforeEach(() => {
  jest.resetAllMocks();
  mockApi.get.mockImplementation((url: string) =>
    Promise.resolve(
      url === "/notifications"
        ? {
            data: {
              unread: 2,
              groups: [
                { kind: "like", post_id: 4, actors: ["ben", "cyd"], actor_count: 5, latest_at: now - 120, unread: true },
                { kind: "follow", post_id: null, actors: ["dee"], actor_count: 1, latest_at: now - 7200, unread: false },
                { kind: "message_request", post_id: null, actors: ["eve"], actor_count: 1, latest_at: now, unread: true },
              ],
            },
          }
        : { data: { off: ["repost"] } },
    ),
  );
  mockApi.post.mockResolvedValue({});
  mockApi.put.mockResolvedValue({});
});

test("groups read naturally and link to the right place", async () => {
  await act(async () => { render(<NotificationsPage />); });
  const like = screen.getByText("liked your post");
  expect(like.closest("li")).toHaveTextContent("ben and 4 others liked your post · 2m");
  expect(like).toHaveAttribute("href", "/post/4");
  expect(screen.getByText("sent you a message request")).toHaveAttribute("href", "/messages?tab=requests");
  expect(screen.getByText("dee").closest("li")).toHaveTextContent("dee followed you · 2h");
});

test("opening the page marks everything read", async () => {
  await act(async () => { render(<NotificationsPage />); });
  expect(mockApi.post).toHaveBeenCalledWith("/notifications/read");
});

test("kinds can be switched off", async () => {
  await act(async () => { render(<NotificationsPage />); });
  expect(screen.getByRole("checkbox", { name: "Reposts" })).not.toBeChecked();
  await act(async () => { fireEvent.click(screen.getByRole("checkbox", { name: "Likes" })); });
  expect(mockApi.put).toHaveBeenCalledWith("/notifications/settings", { off: ["repost", "like"] });
});

test("ago", () => {
  expect(ago(100, 130)).toBe("just now");
  expect(ago(0, 90_000)).toBe("1d");
});
