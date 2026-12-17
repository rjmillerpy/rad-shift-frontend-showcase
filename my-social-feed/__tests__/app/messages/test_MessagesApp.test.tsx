/** The messages page: setup on a new browser, chats and requests kept apart, ?to= opens one. */
import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import MessagesApp, { isIncomingRequest } from "@/app/messages/MessagesApp";
import api from "@/lib/api";
import { loadDevice } from "@/lib/dmKeys";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn() } }));
jest.mock("@/lib/dmKeys", () => ({ loadDevice: jest.fn(), serverBackup: jest.fn(async () => null), MIN_PASSPHRASE: 12 }));
jest.mock("@/hooks/useLiveEvents", () => ({ useLiveEvents: () => {} }));
jest.mock("@/components/FloatingButtons", () => () => null);
jest.mock("@/app/messages/ConversationView", () => {
  const Stub = ({ conversationId }: { conversationId: number }) => <p>conversation {conversationId}</p>;
  Stub.displayName = "ConversationViewStub";
  return Stub;
});
let search = new URLSearchParams();
jest.mock("next/navigation", () => ({ useSearchParams: () => search }));
const mockApi = api as unknown as { get: jest.Mock; post: jest.Mock };
const mockLoad = loadDevice as jest.Mock;

const conv = (id: number, username: string, status: string, requested_by_me = false, unread = 0) => ({
  id, me_id: 1, username, profile_picture_url: null, status, requested_by_me, last_message_at: 1, unread, devices: [],
});

beforeEach(() => {
  jest.clearAllMocks();
  search = new URLSearchParams();
  mockApi.get.mockImplementation((url: string) =>
    Promise.resolve(
      url === "/profile/me"
        ? { data: { username: "ann" } }
        : { data: { conversations: [conv(1, "ben", "active", false, 2), conv(2, "cyd", "request"), conv(3, "dee", "request", true)] } },
    ),
  );
});

test("a browser without a key is offered setup", async () => {
  mockLoad.mockResolvedValue(undefined);
  await act(async () => { render(<MessagesApp />); });
  expect(screen.getByRole("heading", { name: "Set up encrypted messages" })).toBeInTheDocument();
});

test("chats and incoming requests are separate tabs", async () => {
  mockLoad.mockResolvedValue({ id: 1 });
  await act(async () => { render(<MessagesApp />); });
  expect(screen.getByRole("button", { name: /ben · 2 new/ })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /dee · request sent/ })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /cyd/ })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("tab", { name: "Requests (1)" }));
  expect(screen.getByRole("button", { name: "cyd" })).toBeInTheDocument();
});

test("?to= opens a conversation with that person", async () => {
  search = new URLSearchParams("to=ben");
  mockLoad.mockResolvedValue({ id: 1 });
  mockApi.post.mockResolvedValue({ data: { id: 1 } });
  await act(async () => { render(<MessagesApp />); });
  expect(mockApi.post).toHaveBeenCalledWith("/dm/conversations", { username: "ben" });
  expect(screen.getByText("conversation 1")).toBeInTheDocument();
});

test("isIncomingRequest", () => {
  expect(isIncomingRequest(conv(1, "a", "request") as never)).toBe(true);
  expect(isIncomingRequest(conv(1, "a", "request", true) as never)).toBe(false);
  expect(isIncomingRequest(conv(1, "a", "active") as never)).toBe(false);
});
