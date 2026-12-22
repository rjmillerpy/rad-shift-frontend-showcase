/** One message: what each state shows, and who gets which buttons. */
import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import api from "@/lib/api";
import MessageItem from "@/components/groups/MessageItem";
import { chatOf, messageOf, refusal } from "./_fixtures";
import { fullText } from "../../../test-utils/fullText";
import { moreAction } from "../../../test-utils/postToolbar";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() } }));
const mockApi = api as unknown as { get: jest.Mock; post: jest.Mock; put: jest.Mock; delete: jest.Mock };

jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }) }));
const onReply = jest.fn();
const onAct = jest.fn();
const onChanged = jest.fn();
const show = (message = messageOf(), chat = chatOf()) =>
  render(<ul><MessageItem chat={chat} message={message} onReply={onReply} onAct={onAct} onChanged={onChanged} /></ul>);

beforeEach(() => {
  jest.resetAllMocks();
  localStorage.setItem("token", "t");
  for (const call of [mockApi.post, mockApi.put, mockApi.delete]) call.mockResolvedValue({ data: {} });
});

test("a removed message says which rule, and an admin can put it back", async () => {
  show(messageOf({ state: "removed", text: null, removed_rule: "Rule 1: No spoilers" }));
  expect(screen.getByText(/Message removed. Rule 1: No spoilers/)).toBeInTheDocument();
  await act(async () => { fireEvent.click(screen.getByText("Put back")); });
  expect(mockApi.post).toHaveBeenCalledWith("/groups/7/messages/5/restore");
  expect(onChanged).toHaveBeenCalled();
});

test("members see the placeholder without the button", () => {
  show(messageOf({ state: "removed", text: null, removed_rule: "x" }), chatOf({ my_role: "member", my_username: "dee" }));
  expect(screen.queryByText("Put back")).not.toBeInTheDocument();
});

test.each([["deleted", "Deleted message"], ["blocked", "Message from someone you\x27ve blocked"]] as const)("%s", (state, words) => {
  show(messageOf({ state, text: null }));
  expect(screen.getByText(words)).toBeInTheDocument();
  expect(screen.queryByText("Reply")).not.toBeInTheDocument();
});

test("Remove shows only for people below you", () => {
  const { unmount } = show(messageOf({ username: "ben" }));
  fireEvent.click(screen.getByText("Remove"));
  expect(onAct).toHaveBeenCalledWith({ kind: "remove", username: "ben", messageId: 5 });
  unmount();
  show(messageOf({ username: "ben" }), chatOf({ my_role: "admin", my_username: "dee" }));
  expect(screen.queryByText("Remove")).not.toBeInTheDocument();
});

test("reacting, and taking it back", async () => {
  show(messageOf({ reactions: [{ emoji: "🔥", count: 2, mine: true, usernames: ["ann", "ben"] }] }));
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "🔥 2, take yours back" })); });
  expect(mockApi.put).toHaveBeenCalledWith("/groups/7/messages/5/reaction", { emoji: "🔥", on: false });
  fireEvent.click(screen.getByText("React"));
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "React 👍" })); });
  expect(mockApi.put).toHaveBeenLastCalledWith("/groups/7/messages/5/reaction", { emoji: "👍", on: true });
});

test("my own: delete, no report, and who has seen it", async () => {
  const members = chatOf().members.map((m) => (m.username === "ben" ? { ...m, read_up_to: 9 } : m));
  show(messageOf({ mine: true, username: "ann" }), chatOf({ members }));
  expect(screen.getByText(fullText("Seen by ben"))).toBeInTheDocument();
  expect(screen.queryByText(/Report/)).not.toBeInTheDocument();
  mockApi.delete.mockRejectedValue(refusal("Message not found", 404));
  await act(async () => { fireEvent.click(screen.getByText("Delete")); });
  expect(screen.getByRole("alert")).toHaveTextContent("Message not found");
});

test("a shared post is the real one; a vanished one says so", async () => {
  const post = { id: 40, text: "look at this", username: "eve", likes: 1, reposts: 0, shares: 0, saves: 0, laughs: 0, liked_by_me: false };
  mockApi.post.mockResolvedValue({ data: { likes: 2, action: "liked" } });
  const { unmount } = show(messageOf({ kind: "post", text: null, post: post as never }));
  const like = moreAction("Like");
  await act(async () => { fireEvent.click(like); });
  expect(mockApi.post).toHaveBeenCalledWith("/posts/like/40");
  expect(moreAction("Like")).toHaveTextContent("2");
  unmount();
  show(messageOf({ kind: "post", text: null, post: null }));
  expect(screen.getByText(/isn\x27t available any more/)).toBeInTheDocument();
});

test("a shared post keeps its content warning", () => {
  const post = { id: 40, text: "spoiler!", username: "eve", likes: 0, reposts: 0, shares: 0, saves: 0, laughs: 0, content_warning: "gore" };
  show(messageOf({ kind: "post", post: post as never, text: null }));
  expect(screen.queryByText("spoiler!")).not.toBeInTheDocument();
  fireEvent.click(screen.getByText("Show post"));
  expect(screen.getByText("spoiler!")).toBeInTheDocument();
});

test("system lines, replies and pictures", () => {
  const { unmount } = show(messageOf({ kind: "system", text: "ann changed the rules" }));
  expect(screen.getByText(fullText("ann changed the rules"))).toBeInTheDocument();
  unmount();
  show(messageOf({ reply_to: { id: 3, username: "ben", text: null }, image_url: "https://img/p.png" }));
  expect(screen.getByText(fullText(/ben: a message you can\x27t see/))).toHaveAttribute("href", "#message-3");
  expect(screen.getByAltText("Picture from cyd")).toBeInTheDocument();
  fireEvent.click(screen.getByText("Reply"));
  expect(onReply).toHaveBeenCalled();
});
