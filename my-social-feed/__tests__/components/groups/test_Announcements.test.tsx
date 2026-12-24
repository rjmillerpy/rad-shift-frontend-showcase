/** @jest-environment jsdom */
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import api from "@/lib/api";
import type { Chat, ChatMessage, ChatOverview, Member } from "@/types/group";
import Conversation from "@/components/groups/Conversation";
import Composer from "@/components/groups/Composer";
import PeoplePanel from "@/components/groups/PeoplePanel";
import NewChatForm from "@/components/groups/NewChatForm";
import InvitationCard from "@/components/groups/InvitationCard";
import LogPanel from "@/components/groups/LogPanel";

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() },
}));
jest.mock("@/hooks/useSiteRules", () => ({
  useSiteRules: () => ({ rules: [{ key: "spam", title: "spam" }] }),
}));
jest.mock("@/hooks/useList", () => ({
  useList: (path: string) => ({
    items: path.endsWith("/log") ? [
      { id: 1, actor: "ren", target: "mira", action: "poster", created_at: 1700000000 },
      { id: 2, actor: "ren", target: "mira", action: "poster_off",
        rule: "spam", created_at: 1700000100 },
    ] : [],
    run: jest.fn(),
  }),
}));
jest.mock("@/components/ReportButton", () => ({
  __esModule: true, default: () => <button>report</button>,
}));
jest.mock("@/hooks/useChat", () => ({
  useThread: () => ({
    messages: [], loading: false, has_more: false, error: "",
    refresh: jest.fn(), loadOlder: jest.fn(),
  }),
}));

const mira: Member = {
  username: "mira", role: "member", poster: false,
  profile_picture_url: null, muted_until: null, read_up_to: null,
};
const ren: Member = { ...mira, username: "ren", role: "owner", poster: true };
const chat: Chat = {
  id: 7, name: "park", kind: "announce", member_count: 12840,
  my_username: "mira", my_role: "member", i_post: false,
  members: [ren, mira], rules: [{ id: "4", text: "named hosts post updates" }],
  rules_version: 1, muted_until: null, mute_rule: null, show_receipts: false,
  notify: "none", votes_open_to_members: false, older_messages_waiting: false,
};
const overview: ChatOverview = {
  tools: { channels: true, threads: false, pins: false, polls_events: true },
  channels: [], slow_modes: [], main_pins: 0,
};
const message = {
  id: 21, kind: "text", username: "ren", state: "ok", text: "gate’s open",
  created_at: 1700000000, mine: false, reactions: [], thread: null,
} as unknown as ChatMessage;
const audience = {
  chat: "park", members: 12840, notified: 76,
  author: "mira", replies: "reactions only",
};
const room = {
  chat, overview, channel: 0, messages: [message], hasMore: false,
  loading: false, revision: 1, onOlder: jest.fn(), onSelect: jest.fn(),
  onAct: jest.fn(), onChanged: jest.fn(),
};
const composer = {
  chat: { ...chat, i_post: true }, replyTo: null,
  onClearReply: jest.fn(), onSent: jest.fn(),
};
const owner: Chat = { ...chat, my_role: "owner", my_username: "ren", i_post: true };
const people = {
  chat: owner, onAct: jest.fn(),
  run: jest.fn((call: () => Promise<unknown>) => { void call(); }),
};

beforeEach(() => {
  jest.clearAllMocks();
  (api.get as jest.Mock).mockResolvedValue({ data: audience });
  (api.post as jest.Mock).mockResolvedValue({ data: { id: 7 } });
  (api.put as jest.Mock).mockResolvedValue({ data: {} });
});

test.each(["member", "admin", "owner"] as const)(
  "%s without posting permission has no main composer", (role) => {
    render(<Conversation {...room} chat={{ ...chat, my_role: role }} />);
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByRole("navigation", { name: "channels" })).toBeNull();
    expect(screen.queryByRole("button", { name: /^reply$/i })).toBeNull();
    expect(screen.queryByText("start a thread")).toBeNull();
    expect(screen.queryByText("open a thread")).toBeNull();
    expect(screen.getByText("only named posters can post here.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "React" })).toBeTruthy();
    expect(screen.getByText("reactions only")).toBeTruthy();
  },
);

test("notifications show off by default and respect a saved choice", () => {
  const view = render(<Conversation {...room} />);
  expect(screen.getByText(/notifications · off/)).toBeTruthy();
  view.rerender(<Conversation {...room} chat={{ ...chat, notify: "mentions" }} />);
  expect(screen.getByText(/notifications · mentions/)).toBeTruthy();
  expect(api.put).not.toHaveBeenCalled();
});

test("review loads the audience and only a second action publishes", async () => {
  render(<Composer {...composer} />);
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "bridge work" } });
  fireEvent.click(screen.getByRole("button", { name: "review post" }));
  const publish = await screen.findByRole("button", { name: "post announcement" });
  expect(api.get).toHaveBeenCalledWith("/groups/7/audience");
  const review = within(screen.getByRole("dialog"));
  expect(review.getByText("park")).toBeTruthy();
  expect(review.getByText(/12,840 people · 76 notified/)).toBeTruthy();
  expect(review.getByText("mira")).toBeTruthy();
  expect(review.getByText(/replies · reactions only/)).toBeTruthy();
  expect(review.getByText("bridge work")).toBeTruthy();
  expect(api.post).not.toHaveBeenCalled();
  fireEvent.click(publish);
  await waitFor(() => expect(composer.onSent).toHaveBeenCalledTimes(1));
  expect(api.post).toHaveBeenCalledTimes(1);
  const [path, body] = (api.post as jest.Mock).mock.calls[0];
  expect(path).toBe("/groups/7/messages");
  expect(body.get("text")).toBe("bridge work");
  expect(body.has("reply_to")).toBe(false);
  expect(body.has("thread_of")).toBe(false);
});

test("enter reviews, escape keeps the draft", async () => {
  render(<Composer {...composer} />);
  const box = screen.getByRole("textbox") as HTMLTextAreaElement;
  fireEvent.change(box, { target: { value: "keep me" } });
  fireEvent.keyDown(box, { key: "Enter" });
  await screen.findByText("post announcement");
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(box.value).toBe("keep me");
  expect(api.post).not.toHaveBeenCalled();
});

test("a failed audience request cannot publish", async () => {
  (api.get as jest.Mock).mockRejectedValueOnce(new Error("offline"));
  render(<Composer {...composer} />);
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "hello" } });
  fireEvent.click(screen.getByText("review post"));
  await screen.findByRole("alert");
  expect(screen.queryByText("post announcement")).toBeNull();
  expect(api.post).not.toHaveBeenCalled();
});

test("a poster can open a thread without sending a reply", async () => {
  render(<Conversation {...room} chat={{ ...chat, i_post: true }} />);
  fireEvent.click(screen.getByText("open a thread"));
  await waitFor(() => expect(room.onChanged).toHaveBeenCalled());
  expect(api.put).toHaveBeenCalledWith("/groups/7/messages/21/thread/open");
  expect(api.post).not.toHaveBeenCalled();
});

test("members can reply inside an open thread", async () => {
  const root = { ...message, thread: {
    replies: 0, closed: false, closed_rule: null, last_reply_at: null,
  } };
  render(<Conversation {...room} messages={[root]} />);
  fireEvent.click(screen.getByText("reply in thread"));
  const box = screen.getByRole("textbox", { name: "reply in thread" });
  fireEvent.change(box, { target: { value: "thanks" } });
  fireEvent.keyDown(box, { key: "Enter" });
  await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
  expect((api.post as jest.Mock).mock.calls[0][1].get("thread_of")).toBe("21");
  expect(api.get).not.toHaveBeenCalledWith("/groups/7/audience");
});

test("a closed thread stays readable without a reply box", () => {
  const root = { ...message, thread: {
    replies: 2, closed: true, closed_rule: "spam", last_reply_at: null,
  } };
  render(<Conversation {...room} messages={[root]} />);
  expect(screen.queryByText("reply in thread")).toBeNull();
  fireEvent.click(screen.getByText("read closed thread"));
  expect(screen.queryByRole("textbox")).toBeNull();
});

test("owner grants posting access and removal requires a rule", async () => {
  render(<PeoplePanel {...people} />);
  const person = within(screen.getByRole("listitem", { name: "mira" }));
  fireEvent.click(person.getByText("make poster"));
  expect(api.put).not.toHaveBeenCalled();
  fireEvent.click(person.getByText("confirm change"));
  await person.findByText("remove poster");
  expect(api.put).toHaveBeenCalledWith("/groups/7/posters/mira", { on: true });
  expect(person.getByText("poster")).toBeTruthy();
  fireEvent.click(person.getByText("remove poster"));
  const confirm = person.getByText("confirm change") as HTMLButtonElement;
  expect(confirm.disabled).toBe(true);
  fireEvent.click(confirm);
  expect(api.put).toHaveBeenCalledTimes(1);
  fireEvent.change(person.getByLabelText("written rule"), { target: { value: "chat:4" } });
  fireEvent.click(confirm);
  await person.findByText("make poster");
  expect(api.put).toHaveBeenLastCalledWith("/groups/7/posters/mira", {
    on: false, rule: "chat:4",
  });
});

test("admins cannot grant posting access", () => {
  render(<PeoplePanel {...people} chat={{ ...chat, my_role: "admin" }} />);
  expect(screen.queryByText("make poster")).toBeNull();
  expect(screen.queryByText("remove poster")).toBeNull();
});

test("search carries the prefix and opaque cursor across pages", async () => {
  (api.get as jest.Mock)
    .mockResolvedValueOnce({ data: { members: [mira], next: "a+/=" } })
    .mockResolvedValueOnce({ data: { members: [{ ...mira, username: "milo" }], next: null } })
    .mockResolvedValueOnce({ data: { members: [mira], next: "a+/=" } });
  render(<PeoplePanel {...people} />);
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: "mi" } });
  fireEvent.click(screen.getByText("search"));
  fireEvent.click(await screen.findByText("next page"));
  await screen.findByText("milo");
  expect(api.get).toHaveBeenNthCalledWith(1, "/groups/7/members", { params: { q: "mi" } });
  expect(api.get).toHaveBeenNthCalledWith(2, "/groups/7/members", {
    params: { q: "mi", after: "a+/=" },
  });
  expect(screen.queryByText("next page")).toBeNull();
  fireEvent.click(screen.getByText("previous page"));
  await screen.findByText("mira");
  expect(api.get).toHaveBeenLastCalledWith("/groups/7/members", { params: { q: "mi" } });
});

test("ordinary chat is the default and announcements are explicit", async () => {
  const started = jest.fn();
  render(<NewChatForm onStarted={started} />);
  expect((screen.getByRole("radio", { name: /ordinary group/ }) as HTMLInputElement).checked).toBe(true);
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "park" } });
  fireEvent.click(screen.getByText("Start chat"));
  await waitFor(() => expect(started).toHaveBeenCalledTimes(1));
  expect(api.post).toHaveBeenCalledWith("/groups", {
    name: "park", usernames: [], rules: [],
  });
  fireEvent.click(screen.getByRole("radio", { name: /announcement chat/ }));
  fireEvent.click(screen.getByText("Start chat"));
  await waitFor(() => expect(started).toHaveBeenCalledTimes(2));
  expect(api.post).toHaveBeenLastCalledWith("/groups", {
    name: "park", usernames: [], rules: [], announce: true,
  });
});

test("announcement invite explains posting before joining", async () => {
  const joined = jest.fn();
  const invitation = {
    id: 4, chat_id: 7, kind: "invite" as const, chat_kind: "announce" as const,
    invited_by: "ren", name: "park", member_count: 12840,
    rules: chat.rules, rules_version: 1, already_in: false,
    has_someone_i_blocked: true,
  };
  const view = render(<InvitationCard invitation={invitation}
    onJoined={joined} onChanged={jest.fn()} />);
  expect(screen.getByText(/a few people post here/)).toBeTruthy();
  expect(screen.getByText(/notifications start off/)).toBeTruthy();
  expect(screen.getByText(/blocked/)).toBeTruthy();
  const join = screen.getByText("join chat") as HTMLButtonElement;
  expect(join.disabled).toBe(true);
  fireEvent.click(screen.getByLabelText("i agree to the rules"));
  expect(join.disabled).toBe(false);
  view.rerender(<InvitationCard invitation={{ ...invitation, rules_version: 2 }}
    onJoined={joined} onChanged={jest.fn()} />);
  expect(join.disabled).toBe(true);
  fireEvent.click(screen.getByLabelText("i agree to the rules"));
  fireEvent.click(join);
  await waitFor(() => expect(joined).toHaveBeenCalledWith(7));
  expect(api.post).toHaveBeenCalledWith("/groups/invitations/4/accept", {
    rules_version: 2, share_history: false,
  });
});

test("poster changes read plainly in the public log", () => {
  render(<LogPanel chatId={7} />);
  expect(screen.getByText(/ren gave posting access to mira/)).toBeTruthy();
  expect(screen.getByText(/ren took posting access away from mira/)).toBeTruthy();
  expect(screen.getByText(/spam/)).toBeTruthy();
});
