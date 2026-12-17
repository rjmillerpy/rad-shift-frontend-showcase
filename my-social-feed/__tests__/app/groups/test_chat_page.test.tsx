/** The chat page: loading, live updates, older messages, and acting by a rule. */
import React from "react";
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import api from "@/lib/api";
import ChatPage from "@/app/groups/[id]/page";
import type { LiveEvent } from "@/lib/realtime";
import { chatOf, messageOf, person, refusal, serve } from "../../components/groups/_fixtures";

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn() } }));
const mockApi = api as unknown as { get: jest.Mock; post: jest.Mock; put: jest.Mock; delete: jest.Mock };

let live: ((e: LiveEvent) => void) | undefined;
jest.mock("@/hooks/useLiveEvents", () => ({ useLiveEvents: (_t: string[], fn: (e: LiveEvent) => void) => { live = fn; } }));
jest.mock("@/components/FloatingButtons", () => () => null);
const push = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push }), useParams: () => ({ id: "7" }) }));

const page = (...texts: string[]) => ({ messages: texts.map((text, i) => messageOf({ id: 10 + i, text })), has_more: false });
const hidden = (value: boolean) => Object.defineProperty(document, "hidden", { value, configurable: true });
const open = async (routes: Record<string, unknown> = {}) => {
  serve(mockApi.get, { "/groups/7": chatOf(), "/groups/7/messages": page("first"), "/groups/7/links": { links: [] }, ...routes });
  await act(async () => { render(<ChatPage />); });
};
const about = async (tab?: string) => {
  fireEvent.click(screen.getByText("People, rules and log"));
  if (tab) await act(async () => { fireEvent.click(screen.getByRole("tab", { name: tab })); });
};
const click = async (name: string | RegExp) => { await act(async () => { fireEvent.click(screen.getByRole("button", { name })); }); };

beforeEach(() => {
  jest.resetAllMocks();
  hidden(false);
  window.confirm = jest.fn(() => true);
  for (const call of [mockApi.post, mockApi.put, mockApi.delete]) call.mockResolvedValue({ data: { id: 8 } });
});

test("new messages arrive live, but a background tab waits until it\x27s looked at", async () => {
  await open();
  expect(screen.getByText("first")).toBeInTheDocument();
  serve(mockApi.get, { "/groups/7": chatOf(), "/groups/7/messages": page("first", "second") });
  await act(async () => { live?.({ type: "group", chat_id: 99 }); });
  expect(screen.queryByText("second")).not.toBeInTheDocument();
  hidden(true);
  await act(async () => { live?.({ type: "group", chat_id: 7 }); });
  expect(screen.queryByText("second")).not.toBeInTheDocument();
  hidden(false);
  await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
  expect(screen.getByText("second")).toBeInTheDocument();
});

test("older messages load above and survive a refresh", async () => {
  const newest = { messages: [messageOf({ id: 20, text: "new" })], has_more: true };
  const older = { messages: [messageOf({ id: 4, text: "old" })], has_more: false };
  mockApi.get.mockImplementation((url: string, config?: { params?: { before?: number } }) => {
    if (url === "/groups/7") return Promise.resolve({ data: chatOf() });
    return Promise.resolve({ data: config?.params?.before ? { ...older } : { ...newest, messages: [...newest.messages] } });
  });
  await act(async () => { render(<ChatPage />); });
  await click("Show older messages");
  expect(screen.getByText("old")).toBeInTheDocument();
  await act(async () => { live?.({ type: "group", chat_id: 7 }); });
  expect(screen.getAllByText(/^(old|new)$/).map((e) => e.textContent)).toEqual(["old", "new"]);
  expect(screen.queryByText("Show older messages")).not.toBeInTheDocument();
});

test("being banned while in it shows the rule, not the chat", async () => {
  await open();
  mockApi.get.mockRejectedValue(refusal("You\x27re banned from pier until 1 Jan. The rule: Site rule: Spam"));
  await act(async () => { live?.({ type: "group", chat_id: 7 }); });
  expect(screen.getByRole("alert")).toHaveTextContent("The rule: Site rule: Spam");
  expect(screen.queryByText("first")).not.toBeInTheDocument();
});

test("removing a message needs a rule", async () => {
  await open();
  await click("Remove");
  const dialog = within(screen.getByRole("dialog"));
  expect(dialog.getByText("Confirm")).toBeDisabled();
  expect(dialog.getByText(/Opinions are never a reason/)).toBeInTheDocument();
  fireEvent.change(dialog.getByLabelText("Which rule did they break?"), { target: { value: "chat:ab12" } });
  await act(async () => { fireEvent.click(dialog.getByText("Confirm")); });
  expect(mockApi.post).toHaveBeenCalledWith("/groups/7/messages/10/remove", { rule: "chat:ab12" });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
});

test.each([
  ["Mute", "For", "72", "/groups/7/mutes", { username: "cyd", hours: 72, rule: "site:spam" }],
  ["Remove or ban", "What happens", "0", "/groups/7/bans", { username: "cyd", days: 0, rule: "site:spam" }],
  ["Remove or ban", "What happens", "permanent", "/groups/7/bans", { username: "cyd", permanent: true, rule: "site:spam" }],
])("%s (%s %s)", async (label, field, value, url, body) => {
  await open();
  await about();
  await act(async () => { fireEvent.click(within(screen.getByRole("listitem", { name: "cyd" })).getByText(label)); });
  const dialog = within(screen.getByRole("dialog"));
  fireEvent.change(dialog.getByLabelText("Which rule did they break?"), { target: { value: "site:spam" } });
  fireEvent.change(dialog.getByLabelText(field), { target: { value } });
  mockApi.post.mockRejectedValueOnce(refusal("Your ban power is paused", 429));
  await act(async () => { fireEvent.click(dialog.getByText("Confirm")); });
  expect(dialog.getByRole("alert")).toHaveTextContent("paused");
  await act(async () => { fireEvent.click(dialog.getByText("Confirm")); });
  expect(mockApi.post).toHaveBeenLastCalledWith(url, body);
});

test("people: roles, invites and links", async () => {
  await open({ "/groups/7/links": { links: [{ id: 3, token: "tok", expires_at: 1_797_000_000, max_uses: 25, uses: 1 }] } });
  await act(async () => { await about(); });
  const cyd = within(screen.getByRole("listitem", { name: "cyd" }));
  await act(async () => { fireEvent.click(cyd.getByText("Make admin")); });
  expect(mockApi.put).toHaveBeenCalledWith("/groups/7/members/cyd/role", { role: "admin" });
  await act(async () => { fireEvent.click(cyd.getByText("Make owner")); });
  expect(mockApi.put).toHaveBeenLastCalledWith("/groups/7/members/cyd/role", { role: "owner" });
  await act(async () => { fireEvent.click(within(screen.getByRole("listitem", { name: "ben" })).getByText("Take admin away")); });
  expect(mockApi.put).toHaveBeenLastCalledWith("/groups/7/members/ben/role", { role: "member" });
  fireEvent.change(screen.getByLabelText("Invite people (usernames)"), { target: { value: "@eve, fay eve" } });
  await click("Invite");
  expect(mockApi.post).toHaveBeenCalledWith("/groups/7/invitations", { usernames: ["eve", "fay"] });
  expect(screen.getByRole("status")).toHaveTextContent("They choose whether to join");
  expect(screen.getByLabelText("Invite link")).toHaveValue("http://localhost/groups/join/tok");
  await act(async () => { fireEvent.click(screen.getByText("Turn off")); });
  expect(mockApi.delete).toHaveBeenCalledWith("/groups/7/links/3");
  await act(async () => { fireEvent.click(screen.getByText("Make a link")); });
  expect(mockApi.post).toHaveBeenLastCalledWith("/groups/7/links", {});
});

test("a member gets no admin buttons, but can call a vote in a big chat", async () => {
  const members = [person("ann"), person("ben", "admin"), person("cyd", "owner", { muted_until: 4_000_000_000 })];
  await open({ "/groups/7": chatOf({ my_role: "member", members, votes_open_to_members: true }) });
  await about();
  for (const label of ["Mute", "Remove or ban", "Make admin", "Invite links"]) expect(screen.queryByText(label)).not.toBeInTheDocument();
  expect(screen.getAllByText("Start a vote to remove as admin")).toHaveLength(1); // never the owner
  await act(async () => { fireEvent.click(screen.getByText("Start a vote to remove as admin")); });
  expect(mockApi.post).toHaveBeenCalledWith("/groups/7/votes", { kind: "remove_admin", username: "ben" });
});

test("the log reads as sentences, and site decisions say RadShift", async () => {
  const entry = (id: number, action: string, extra = {}) => ({ id, action, actor: null, target: "cyd", rule: null, detail: null, created_at: 1_797_000_000, ...extra });
  await open({ "/groups/7/log": { actions: [
    entry(1, "ban", { actor: "ben", rule: "Site rule: Spam", detail: "until 1 Jan" }), entry(2, "vote_overturn_ban"),
    entry(3, "moderators_ban"), entry(4, "pause_bans"), entry(5, "new_owner"), entry(6, "something_new", { target: null }),
  ] } });
  await about("Log");
  for (const line of [/^ben banned cyd \(until 1 Jan\)/, /^Members voted to lift the ban on cyd/, /^RadShift banned cyd/, /^RadShift paused the ban power of cyd/, /^cyd became the owner/, /^Someone who left something new/])
    expect(screen.getAllByRole("listitem").some((li) => line.test(li.textContent ?? ""))).toBe(true);
});

test("bans: lift, agree to permanent, or put it to a vote", async () => {
  const ban = { id: 2, username: "dee", rule: "Site rule: Spam", expires_at: 1_797_000_000, awaiting_second_admin: true };
  const vote = { id: 6, kind: "overturn_ban", target: "dee", status: "open", closes_at: 1_797_000_000, yes: null, no: null, my_vote: null, can_vote: true };
  const over = { ...vote, id: 5, kind: "remove_admin", target: "ben", status: "failed", yes: 2, no: 9 };
  await open({ "/groups/7": chatOf({ votes_open_to_members: true }), "/groups/7/bans": { bans: [ban, { ...ban, id: 3, username: "eve", expires_at: null, awaiting_second_admin: false }] }, "/groups/7/votes": { votes: [vote, over, { ...vote, id: 7, can_vote: false }] } });
  await about("Bans");
  expect(screen.getByText(/· permanent/)).toBeInTheDocument();
  await click("Agree to permanent");
  expect(mockApi.post).toHaveBeenCalledWith("/groups/7/bans/2/confirm");
  await act(async () => { fireEvent.click(screen.getAllByText("Lift")[0]); });
  expect(mockApi.delete).toHaveBeenCalledWith("/groups/7/bans/2");
  await act(async () => { fireEvent.click(screen.getAllByText("Start a vote to lift it")[0]); });
  expect(mockApi.post).toHaveBeenCalledWith("/groups/7/votes", { kind: "overturn_ban", username: "dee" });
  await click("Yes");
  expect(mockApi.post).toHaveBeenLastCalledWith("/groups/7/votes/6", { yes: true });
  expect(screen.getByText("Didn\x27t pass: 2 yes, 9 no")).toBeInTheDocument();
  expect(screen.getByText(/You joined after it opened/)).toBeInTheDocument();
});

test("changing the rules", async () => {
  await open();
  await about("Rules");
  fireEvent.click(screen.getByText("Change the rules"));
  fireEvent.change(screen.getByLabelText("One rule per line"), { target: { value: "No spoilers\n\n Be kind " } });
  await click("Save");
  expect(mockApi.put).toHaveBeenCalledWith("/groups/7/rules", { rules: ["No spoilers", "Be kind"] });
});

test("settings: receipts, notifications, name, fork, leave and end", async () => {
  await open();
  await about("Settings");
  await act(async () => { fireEvent.click(screen.getByRole("checkbox", { name: "Read receipts" })); });
  expect(mockApi.put).toHaveBeenCalledWith("/groups/7/me", { show_receipts: true, notify: "all" });
  await act(async () => { fireEvent.change(screen.getByLabelText("Tell me about"), { target: { value: "mentions" } }); });
  expect(mockApi.put).toHaveBeenLastCalledWith("/groups/7/me", { show_receipts: false, notify: "mentions" });
  fireEvent.change(screen.getByLabelText("Chat name"), { target: { value: "dock" } });
  await click("Rename");
  expect(mockApi.put).toHaveBeenLastCalledWith("/groups/7/name", { name: "dock" });
  fireEvent.change(screen.getByLabelText("Name"), { target: { value: "free pier" } });
  await click("Start it");
  expect(mockApi.post).toHaveBeenCalledWith("/groups/7/fork", { name: "free pier", include_admins: false });
  expect(push).toHaveBeenCalledWith("/groups/8");
  await click("Leave quietly");
  expect(mockApi.post).toHaveBeenLastCalledWith("/groups/7/leave");
  await click("End the chat");
  expect(mockApi.post).toHaveBeenLastCalledWith("/groups/7/end");
  expect(push).toHaveBeenLastCalledWith("/groups");
});

test("nothing happens if you don\x27t confirm, and a refusal is shown", async () => {
  await open();
  await about("Settings");
  (window.confirm as jest.Mock).mockReturnValue(false);
  await click("Leave quietly");
  expect(mockApi.post).not.toHaveBeenCalled();
  (window.confirm as jest.Mock).mockReturnValue(true);
  mockApi.post.mockRejectedValue(refusal("Only this chat\x27s owner can do that"));
  await click("End the chat");
  expect(screen.getByRole("alert")).toHaveTextContent("Only this chat\x27s owner can do that");
  expect(push).not.toHaveBeenCalled();
});
