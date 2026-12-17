/** The list of chats, invitations, invite links, reviving, and sending a post to a chat. */
import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import api from "@/lib/api";
import GroupsPage from "@/app/groups/page";
import JoinByLinkPage from "@/app/groups/join/[token]/page";
import { refusal, serve } from "../../components/groups/_fixtures";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() } }));
const mockApi = api as unknown as { get: jest.Mock; post: jest.Mock; put: jest.Mock; delete: jest.Mock };

jest.mock("@/hooks/useLiveEvents", () => ({ useLiveEvents: () => {} }));
jest.mock("@/components/FloatingButtons", () => () => null);
const push = jest.fn();
let query = "";
jest.mock("next/navigation", () => ({
  useRouter: () => ({ push }), useParams: () => ({ token: "tok" }), useSearchParams: () => new URLSearchParams(query),
}));
const preview = { chat_id: 7, name: "pier", member_count: 3, rules: [{ id: "a", text: "No spoilers" }], rules_version: 2, has_someone_i_blocked: true, already_in: false };
const invitation = { ...preview, id: 4, kind: "revive", invited_by: "ben" };
const chat = { id: 7, name: "pier", member_count: 3, unread: 2, notify: "all", last_message_at: 1, last_message: "ben: hi" };
const open = async (list: object = { chats: [chat], invitations: [] }, ended: object[] = []) => {
  serve(mockApi.get, { "/groups": list, "/groups/ended": { chats: ended }, "/groups/join/tok": preview });
  await act(async () => { render(<GroupsPage />); });
};
const click = async (name: string | RegExp) => { await act(async () => { fireEvent.click(screen.getByRole("button", { name })); }); };

beforeEach(() => {
  jest.resetAllMocks();
  query = "";
  localStorage.setItem("token", "t");
  mockApi.post.mockResolvedValue({ data: { id: 7 } });
});

test("opens a chat", async () => {
  await open();
  await click(/pier · 3 · 2 new/);
  expect(push).toHaveBeenCalledWith("/groups/7");
  expect(mockApi.post).not.toHaveBeenCalled();
});

test("with ?share, choosing a chat sends the post there", async () => {
  query = "share=40";
  await open();
  mockApi.post.mockRejectedValueOnce(refusal("Post not found", 404));
  await click(/pier/);
  expect(screen.getByRole("alert")).toHaveTextContent("Post not found");
  expect(push).not.toHaveBeenCalled();
  await click(/pier/);
  const [url, form] = mockApi.post.mock.calls[1];
  expect([url, form.get("post_id")]).toEqual(["/groups/7/messages", "40"]);
  expect(push).toHaveBeenCalledWith("/groups/7");
});

test("an invitation shows the rules first, and old messages need your yes", async () => {
  await open({ chats: [], invitations: [invitation] });
  expect(screen.getByText("No spoilers")).toBeInTheDocument();
  expect(screen.getByText(/Someone you\x27ve blocked/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole("checkbox", { name: /I agree to bring back the old/ }));
  await click("Accept the rules and join");
  expect(mockApi.post).toHaveBeenCalledWith("/groups/invitations/4/accept", { rules_version: 2, share_history: true });
  expect(push).toHaveBeenCalledWith("/groups/7");
});

test("declining, and rules that changed meanwhile", async () => {
  await open({ chats: [], invitations: [invitation] });
  mockApi.post.mockRejectedValueOnce(refusal("The rules changed while you were reading them: have another look", 409));
  const before = mockApi.get.mock.calls.length;
  await click("Accept the rules and join");
  expect(screen.getByRole("alert")).toHaveTextContent("The rules changed");
  expect(mockApi.get.mock.calls.length).toBeGreaterThan(before);
  await click("Decline");
  expect(mockApi.post).toHaveBeenLastCalledWith("/groups/invitations/4/decline");
});

test("starting a chat", async () => {
  await open({ chats: [], invitations: [] });
  await click("New chat");
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: " pier " } });
  fireEvent.change(screen.getByLabelText(/Who to invite/), { target: { value: "@ben, cyd" } });
  fireEvent.change(screen.getByLabelText(/Rules of your own/), { target: { value: "No spoilers\n" } });
  await click("Start chat");
  expect(mockApi.post).toHaveBeenCalledWith("/groups", { name: "pier", usernames: ["ben", "cyd"], rules: ["No spoilers"] });
  expect(push).toHaveBeenCalledWith("/groups/7");
});

test("reviving an ended chat", async () => {
  await open(undefined, [{ id: 9, name: "old pier", ended_at: 1, gone_at: 2 }]);
  mockApi.post.mockRejectedValueOnce(refusal("Chat not found", 404));
  await click("Revive");
  expect(push).not.toHaveBeenCalled();
  await click("Revive");
  expect(mockApi.post).toHaveBeenLastCalledWith("/groups/9/revive");
  expect(push).toHaveBeenCalledWith("/groups/9");
});

describe("an invite link", () => {
  const join = async () => {
    serve(mockApi.get, { "/groups/join/tok": preview });
    await act(async () => { render(<JoinByLinkPage />); });
  };
  test("shows the chat and its rules, then joins", async () => {
    await join();
    expect(screen.getByRole("heading")).toHaveTextContent("Join pier?");
    await click("Accept the rules and join");
    expect(mockApi.post).toHaveBeenCalledWith("/groups/join/tok", { rules_version: 2 });
    expect(push).toHaveBeenCalledWith("/groups/7");
  });
  test("signed out: asks to log in, without calling the API", async () => {
    localStorage.clear();
    await join();
    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute("href", "/login");
    expect(mockApi.get).not.toHaveBeenCalled();
  });
  test("a dead link says so", async () => {
    mockApi.get.mockRejectedValue(refusal("This invite isn\x27t available any more", 404));
    await act(async () => { render(<JoinByLinkPage />); });
    expect(screen.getByRole("alert")).toHaveTextContent("isn\x27t available any more");
  });
});
