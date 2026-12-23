/** Writing: send, pictures, replies, mentions, and being muted. */
import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import api from "@/lib/api";
import Composer from "@/components/groups/Composer";
import { chatOf, messageOf, refusal } from "./_fixtures";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() } }));
const mockApi = api as unknown as { get: jest.Mock; post: jest.Mock; put: jest.Mock; delete: jest.Mock };

const onSent = jest.fn();
const onClearReply = jest.fn();
const show = (chat = chatOf(), replyTo: ReturnType<typeof messageOf> | null = null) =>
  render(<Composer chat={chat} replyTo={replyTo} onClearReply={onClearReply} onSent={onSent} />);
const type = (value: string) => fireEvent.change(screen.getByLabelText("Message pier"), { target: { value } });
beforeEach(() => { jest.resetAllMocks(); mockApi.post.mockResolvedValue({ data: { id: 1 } }); });

test("Enter sends the text, picture and reply; shift+Enter doesn\x27t", async () => {
  show(chatOf(), messageOf());
  type(" hi ");
  const file = new File(["x"], "a.png", { type: "image/png" });
  const picker = screen.getByLabelText("add a picture");
  fireEvent.change(picker, { target: { files: [file] } });
  expect(screen.getByText("a.png")).toBeInTheDocument();
  fireEvent.keyDown(screen.getByLabelText("Message pier"), { key: "Enter", shiftKey: true });
  expect(mockApi.post).not.toHaveBeenCalled();
  await act(async () => { fireEvent.keyDown(screen.getByLabelText("Message pier"), { key: "Enter" }); });
  const [url, form] = mockApi.post.mock.calls[0];
  expect(url).toBe("/groups/7/messages");
  expect([form.get("text"), form.get("reply_to"), form.get("image").name]).toEqual(["hi", "5", "a.png"]);
  expect(screen.getByLabelText("Message pier")).toHaveValue("");
  expect(screen.queryByText("a.png")).not.toBeInTheDocument();
  expect(onSent).toHaveBeenCalled();
  expect(onClearReply).toHaveBeenCalled();
});

test("the picture label keeps a focusable native image picker", () => {
  show();
  const picker = screen.getByLabelText("add a picture");
  expect(picker).toHaveAttribute("type", "file");
  expect(picker).toHaveAttribute("accept", "image/*");
  expect(picker).toHaveAccessibleName("add a picture");
  expect(picker).not.toHaveAttribute("hidden");
  expect(picker.tabIndex).toBe(0);
  picker.focus();
  expect(picker).toHaveFocus();
});

test("a refused message isn\x27t lost", async () => {
  mockApi.post.mockRejectedValue(refusal("Too many messages", 429));
  show();
  type("keep me");
  await act(async () => { fireEvent.click(screen.getByText("Send")); });
  expect(screen.getByRole("alert")).toHaveTextContent("Too many messages");
  expect(screen.getByLabelText("Message pier")).toHaveValue("keep me");
});

test("@ suggests people in the chat", () => {
  show();
  type("hey @b");
  fireEvent.click(screen.getByText("@ben"));
  expect(screen.getByLabelText("Message pier")).toHaveValue("hey @ben ");
  type("mail me at x@b");
  expect(screen.queryByText("@ben")).not.toBeInTheDocument();
});

test("muted: until when and why, and nothing to type in", () => {
  show(chatOf({ muted_until: 4_000_000_000, mute_rule: "Site rule: Spam" }));
  expect(screen.getByRole("status")).toHaveTextContent(/muted here until .*Site rule: Spam/);
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
});
