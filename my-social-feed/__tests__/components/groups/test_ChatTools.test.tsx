import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import api from "@/lib/api";
import ChatTools from "@/components/groups/ChatTools";
import Composer from "@/components/groups/Composer";
import { chatOf } from "./_fixtures";

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));

const post = api.post as jest.Mock;
const put = api.put as jest.Mock;
const tools = { channels: false, threads: false, pins: false, polls_events: false };

beforeEach(() => {
  jest.resetAllMocks();
  put.mockResolvedValue({ data: {} });
  post.mockResolvedValue({ data: { id: 12 } });
});

test("widgets default to owners and admins and games are independently selectable", async () => {
  render(<ChatTools chat={chatOf()} tools={tools} onChanged={jest.fn()} />);
  expect(screen.queryByRole("radio")).toBeNull();
  fireEvent.click(screen.getByRole("checkbox", { name: "widgets" }));
  expect(screen.getByRole("radio", { name: "owners and admins" })).toBeChecked();
  fireEvent.click(screen.getByRole("radio", { name: "everyone here" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "games" }));
  await act(async () => { fireEvent.click(screen.getByText("save changes")); });
  expect(put).toHaveBeenCalledWith("/groups/7/tools", {
    ...tools, widgets: true, games: true, widgets_open: true,
  });
  expect(post).not.toHaveBeenCalled();
});

test("turning widgets off hides its permission choice and cancel restores it", async () => {
  (api.get as jest.Mock).mockResolvedValue({ data: { widgets: [], can_manage: true } });
  render(<ChatTools chat={chatOf()} tools={{ ...tools, widgets: true, widgets_open: true }}
    onChanged={jest.fn()} />);
  await screen.findByText("nothing archived.");
  fireEvent.click(screen.getByRole("checkbox", { name: "widgets" }));
  expect(screen.queryByRole("radio")).toBeNull();
  fireEvent.click(screen.getByText("cancel"));
  expect(screen.getByRole("radio", { name: "everyone here" })).toBeChecked();
  expect(put).not.toHaveBeenCalled();
});

test("members never get the chat tools form", () => {
  render(<ChatTools chat={chatOf({ my_role: "member" })} tools={tools} onChanged={jest.fn()} />);
  expect(screen.queryByRole("form", { name: "chat tools" })).not.toBeInTheDocument();
  expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
});

test.each(["owner", "admin"] as const)("a %s can enable channels and create the first one", async (role) => {
  const changed = jest.fn();
  render(<ChatTools chat={chatOf({ my_role: role })} tools={tools} onChanged={changed} />);
  expect(screen.getByRole("checkbox", { name: "polls and events" })).toBeEnabled();
  expect(screen.queryByText("soon")).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("checkbox", { name: "channels" }));
  expect(screen.getByText("save changes")).toBeDisabled();
  fireEvent.change(screen.getByLabelText(/first new channel/), { target: { value: "#Walks" } });
  await act(async () => { fireEvent.click(screen.getByText("save changes")); });
  expect(put).toHaveBeenCalledWith("/groups/7/tools", { ...tools, channels: true });
  expect(post).toHaveBeenCalledWith("/groups/7/channels", { name: "walks" });
  expect(put.mock.invocationCallOrder[0]).toBeLessThan(post.mock.invocationCallOrder[0]);
  expect(changed).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("heading", { name: "chat tools" })).toHaveFocus();
});

test("a refused tools update doesn't create a channel", async () => {
  put.mockRejectedValueOnce({ response: { status: 400, data: { detail: "No changes" } } });
  render(<ChatTools chat={chatOf()} tools={tools} onChanged={jest.fn()} />);
  fireEvent.click(screen.getByRole("checkbox", { name: "channels" }));
  fireEvent.change(screen.getByLabelText(/first new channel/), { target: { value: "walks" } });
  await act(async () => { fireEvent.click(screen.getByText("save changes")); });
  expect(post).not.toHaveBeenCalled();
  expect(screen.getByRole("alert")).toHaveTextContent("no changes");
  expect(screen.getByLabelText(/first new channel/)).toHaveValue("walks");
});

test("429 keeps text and picture, with an absolute local send time", async () => {
  const next = Math.floor(Date.now() / 1000) + 600;
  const expected = new Date(next * 1000).toLocaleTimeString("en-US", {
    hour: "numeric", minute: "2-digit", hour12: true,
  }).toLowerCase();
  post.mockRejectedValueOnce({ response: {
    status: 429,
    headers: { "x-next-send-at": String(next) },
    data: { detail: "Slow mode is on here. Your message is still in the box." },
  } });
  const sent = jest.fn();
  const clear = jest.fn();
  render(<Composer chat={chatOf()} channel={9} replyTo={null}
    onClearReply={clear} onSent={sent}
    slow={{ channel_id: 9, seconds: 120, until: null, rule: "spam", my_next_send_at: null }} />);
  const box = screen.getByRole("textbox");
  const file = new File(["photo"], "pond.png", { type: "image/png" });
  fireEvent.change(box, { target: { value: "still here" } });
  fireEvent.change(screen.getByLabelText("add a picture"), { target: { files: [file] } });
  await act(async () => { fireEvent.click(screen.getByText("Send")); });
  expect(box).toHaveValue("still here");
  expect(screen.getByText("pond.png")).toBeInTheDocument();
  expect(screen.getByText(/slow mode · one message every 2 min/)).toBeInTheDocument();
  expect(screen.getByText(expected)).toBeInTheDocument();
  expect(screen.getByText(/you can send again at/)).toHaveTextContent(expected);
  expect(sent).not.toHaveBeenCalled();
  expect(clear).not.toHaveBeenCalled();
  await act(async () => { fireEvent.click(screen.getByText("Send")); });
  const body = post.mock.calls[1][1] as FormData;
  expect(body.get("text")).toBe("still here");
  expect(body.get("image")).toBe(file);
  expect(body.get("channel_id")).toBe("9");
  expect(sent).toHaveBeenCalledTimes(1);
});
