/** The notifications page: grouped lines, read on open, per-kind settings. */
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import NotificationsPage from "@/app/notifications/page";
import { ago } from "@/app/notifications/ago";
import api from "@/lib/api";
import { fullText } from "../../../test-utils/fullText";

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn() },
}));

jest.mock("@/components/FloatingButtons", () => () => null);
jest.mock("@/hooks/useLiveEvents", () => ({ useLiveEvents: () => {} }));

const mockApi = api as unknown as {
  get: jest.Mock;
  post: jest.Mock;
  put: jest.Mock;
};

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
                {
                  kind: "like",
                  post_id: 4,
                  actors: ["ben", "cyd"],
                  actor_count: 5,
                  latest_at: now - 120,
                  unread: true,
                },
                {
                  kind: "follow",
                  post_id: null,
                  actors: ["dee"],
                  actor_count: 1,
                  latest_at: now - 7200,
                  unread: false,
                },
                {
                  kind: "message_request",
                  post_id: null,
                  actors: ["eve"],
                  actor_count: 1,
                  latest_at: now,
                  unread: true,
                },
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

  expect(screen.getByText("sent you a message request"))
    .toHaveAttribute("href", "/messages?tab=requests");

  expect(screen.getByText("dee").closest("li"))
    .toHaveTextContent("dee followed you · 2h");
});

test("groups reactions and links to the reacted-to post", async () => {
  mockApi.get.mockImplementation((url: string) =>
    Promise.resolve(
      url === "/notifications"
        ? {
            data: {
              unread: 1,
              groups: [
                {
                  kind: "reaction",
                  post_id: 42,
                  actors: ["RiverBend", "Jo"],
                  actor_count: 2,
                  latest_at: now - 120,
                  unread: true,
                },
              ],
            },
          }
        : { data: { off: [] } },
    ),
  );

  await act(async () => { render(<NotificationsPage />); });

  const reaction = screen.getByText("reacted to ur post");

  expect(reaction).toHaveAttribute("href", "/post/42");
  expect(reaction.closest("li"))
    .toHaveTextContent("RiverBend and Jo reacted to ur post · 2m");

  expect(screen.getByText("RiverBend")).toHaveClass("keep-case");
  expect(screen.getByText("Jo")).toHaveClass("keep-case");

  expect(screen.getByText("RiverBend"))
    .toHaveAttribute("href", "/profile/RiverBend");

  expect(mockApi.post).toHaveBeenCalledWith("/notifications/read");
});

test("summarizes larger reaction groups like likes", async () => {
  mockApi.get.mockResolvedValue({
    data: {
      unread: 0,
      off: [],
      groups: [
        {
          kind: "reaction",
          post_id: 7,
          actors: ["Mara", "Jo"],
          actor_count: 5,
          latest_at: now,
          unread: false,
        },
      ],
    },
  });

  await act(async () => { render(<NotificationsPage />); });

  expect(screen.getByText("reacted to ur post").closest("li"))
    .toHaveTextContent("Mara and 4 others reacted to ur post");
});

test("chat news names the chat, and notices name no moderator", async () => {
  const line = (kind: string, extra = {}) => ({
    kind,
    post_id: null,
    actors: ["ben"],
    actor_count: 1,
    latest_at: now,
    unread: true,
    group_chat_id: 7,
    group_chat_name: "pier",
    ...extra,
  });

  mockApi.get.mockResolvedValue({
    data: {
      unread: 0,
      off: [],
      groups: [
        line("chat_invite"),
        line("chat_mention"),
        line("chat_action"),
        line("moderation", { group_chat_id: null, group_chat_name: null }),
      ],
    },
  });

  await act(async () => { render(<NotificationsPage />); });

  expect(screen.getByText(fullText("invited you to pier")))
    .toHaveAttribute("href", "/groups");

  expect(screen.getByText(fullText("mentioned you in pier")))
    .toHaveAttribute("href", "/groups/7");

  expect(screen.getByText(fullText(/An admin of pier made a decision/)))
    .toHaveAttribute("href", "/groups/7");

  const notice = screen.getByText(/See why, and appeal/);

  expect(notice).toHaveAttribute("href", "/standing");
  expect(notice.closest("li")).not.toHaveTextContent("ben");
});

test("opening the page marks everything read", async () => {
  await act(async () => { render(<NotificationsPage />); });

  expect(mockApi.post).toHaveBeenCalledWith("/notifications/read");
});

test("kinds can be switched off", async () => {
  await act(async () => { render(<NotificationsPage />); });

  expect(screen.getByRole("checkbox", { name: "Reposts" })).not.toBeChecked();

  await act(async () => {
    fireEvent.click(screen.getByRole("checkbox", { name: "Likes" }));
  });

  expect(mockApi.put).toHaveBeenCalledWith(
    "/notifications/settings",
    { off: ["repost", "like"] },
  );
});

test("ago", () => {
  expect(ago(100, 130)).toBe("just now");
  expect(ago(0, 90_000)).toBe("1d");
});
