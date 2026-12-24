import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import api from "@/lib/api";
import ChatRoom from "@/app/groups/[id]/ChatRoom";
import type { ChatOverview } from "@/types/group";
import type { LiveEvent } from "@/lib/realtime";
import { chatOf, messageOf } from "../../components/groups/_fixtures";

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), put: jest.fn(), post: jest.fn(), delete: jest.fn() },
}));
jest.mock("@/components/FloatingButtons", () => () => null);
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }) }));

let mockLive: ((event: LiveEvent) => void) | undefined;
jest.mock("@/hooks/useLiveEvents", () => ({
  useLiveEvents: (_types: string[], callback: (event: LiveEvent) => void) => {
    mockLive = callback;
  },
}));

const get = api.get as jest.Mock;
const put = api.put as jest.Mock;
const post = api.post as jest.Mock;
const base = "/groups/7";
let overview: ChatOverview;
let closed: boolean;
let pins: ReturnType<typeof messageOf>[];

beforeEach(() => {
  jest.resetAllMocks();
  localStorage.clear();
  window.history.replaceState(null, "", "/groups/7");
  Object.defineProperty(document, "hidden", { value: false, configurable: true });
  closed = false;
  pins = [];
  overview = {
    tools: { channels: true, threads: true, pins: true, polls_events: false },
    main_pins: 0,
    slow_modes: [],
    channels: [
      { id: 2, name: "walks", archived: false, pins: 0 },
      { id: 3, name: "old plans", archived: true, pins: 0 },
    ],
  };
  get.mockImplementation(async (url: string, config?: {
    params?: { channel?: number; thread?: number };
  }) => {
    if (url === base) return { data: chatOf() };
    if (url === `${base}/tools`) return { data: overview };
    if (url === `${base}/links`) return { data: { links: [] } };
    if (url === `${base}/pins`) return { data: { messages: pins, has_more: false } };
    if (url === `${base}/messages`) {
      const { channel, thread } = config?.params ?? {};
      if (thread) return { data: {
        messages: [{ ...messageOf({ id: 21, text: "take the steps" }), thread_of: thread }],
        has_more: false,
      } };
      return { data: {
        messages: [{
          ...messageOf({ id: 10, text: channel === 2 ? "the pond" : channel === 3 ? "last year" : "hello" }),
          channel_id: channel ?? null,
          thread_of: null,
          thread: { replies: 1, last_reply_at: null, closed, closed_rule: closed ? "no spam" : null },
        }],
        has_more: false,
      } };
    }
    throw new Error(`unexpected get ${url}`);
  });
  post.mockResolvedValue({ data: { id: 22 } });
  put.mockResolvedValue({ data: {} });
});

async function open() {
  await act(async () => { render(<ChatRoom chatId={7} />); });
}

async function click(name: string | RegExp) {
  await act(async () => { fireEvent.click(screen.getByRole("button", { name })); });
}

test("channels request their own messages, remember the choice and keep drafts separate", async () => {
  await open();
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "main draft" } });
  await click(/^walks$/);
  expect(get).toHaveBeenCalledWith(`${base}/messages`, { params: { channel: 2 } });
  expect(screen.getByText("the pond")).toBeInTheDocument();
  expect(screen.queryByText("hello")).not.toBeInTheDocument();
  expect(screen.getByRole("textbox")).toHaveValue("");
  expect(localStorage.getItem("radshift:group:7:channel")).toBe("2");
  await click(/^main chat$/);
  expect(get).toHaveBeenLastCalledWith(`${base}/tools`);
  expect(get).toHaveBeenCalledWith(`${base}/messages`, { params: {} });
  expect(screen.getByRole("textbox")).toHaveValue("main draft");
});

test("an archived channel has no composer or reply action", async () => {
  await open();
  fireEvent.click(screen.getByText("archived"));
  await click(/^old plans$/);
  expect(await screen.findByText("last year")).toBeInTheDocument();
  expect(screen.getByText("archived · read only")).toBeInTheDocument();
  expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  expect(screen.queryByText("Reply")).not.toBeInTheDocument();
  expect(screen.queryByText("start a thread")).not.toBeInTheDocument();
});

test("a thread fetches replies and posts thread_of without nesting", async () => {
  await open();
  const chip = screen.getByRole("button", { name: /1 reply · open thread/ });
  await act(async () => { fireEvent.click(chip); });
  expect(get).toHaveBeenCalledWith(`${base}/messages`, { params: { thread: 10 } });
  const panel = within(screen.getByRole("region", { name: "thread" }));
  expect(panel.getByRole("heading", { name: "thread" })).toHaveFocus();
  expect(panel.getByText("take the steps")).toBeInTheDocument();
  expect(panel.queryByText("start a thread")).not.toBeInTheDocument();
  fireEvent.change(panel.getByRole("textbox"), { target: { value: "nice, thanks" } });
  await act(async () => { fireEvent.click(panel.getByText("Send")); });
  const [url, body] = post.mock.calls[0];
  expect(url).toBe(`${base}/messages`);
  expect(body.get("thread_of")).toBe("10");
  expect(body.get("text")).toBe("nice, thanks");
  expect(body.has("channel_id")).toBe(false);
  fireEvent.keyDown(panel.getByRole("textbox"), { key: "Escape" });
  await waitFor(() => expect(chip).toHaveFocus());
});

test("a live close removes the thread composer and shows the rule", async () => {
  await open();
  await click(/1 reply · open thread/);
  closed = true;
  await act(async () => { mockLive?.({ type: "group", chat_id: 7 }); });
  const panel = within(screen.getByRole("region", { name: "thread" }));
  expect(panel.getByText(/thread closed. no spam/)).toBeInTheDocument();
  expect(panel.queryByRole("textbox")).not.toBeInTheDocument();
  await click("reopen thread");
  expect(put).toHaveBeenCalledWith(`${base}/messages/10/thread`, { rule: null });
});

test("a pin limit opens the channel's list and lets an admin unpin one", async () => {
  await open();
  pins = Array.from({ length: 5 }, (_, i) =>
    messageOf({ id: 30 + i, text: `saved ${i}` }));
  put.mockRejectedValueOnce({ response: {
    status: 409, data: { detail: "5 messages are pinned here: unpin one first" },
  } });
  await click("more for message 10");
  await click("pin");
  expect(put).toHaveBeenCalledWith(`${base}/messages/10/pin`, { on: true });
  expect(get).toHaveBeenCalledWith(`${base}/pins`, { params: { channel: 0 } });
  const panel = within(screen.getByRole("region", { name: "pinned messages" }));
  expect(panel.getByRole("alert")).toHaveTextContent("unpin one first");
  expect(panel.getByText("saved 0")).toBeInTheDocument();
  expect(panel.getAllByRole("button", { name: "unpin" })).toHaveLength(5);
  pins = pins.slice(1);
  await act(async () => { fireEvent.click(panel.getAllByText("unpin")[0]); });
  expect(put).toHaveBeenLastCalledWith(`${base}/messages/30/pin`, { on: false });
  expect(panel.queryByText("saved 0")).not.toBeInTheDocument();
});

test("disabled tools leave main chat without channel, pin or thread actions", async () => {
  overview.tools = { channels: false, threads: false, pins: false, polls_events: false };
  await open();
  expect(screen.queryByRole("navigation", { name: "channels" })).not.toBeInTheDocument();
  expect(screen.queryByText(/open thread/)).not.toBeInTheDocument();
  expect(screen.queryByLabelText("more for message 10")).not.toBeInTheDocument();
  expect(screen.queryByText("pinned")).not.toBeInTheDocument();
  expect(screen.getByRole("textbox")).toBeInTheDocument();
});
