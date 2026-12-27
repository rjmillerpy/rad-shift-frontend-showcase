import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import "@testing-library/jest-dom";
import ChatRoom from "@/app/groups/[id]/ChatRoom";
import { useChat } from "@/hooks/useChat";
import api from "@/lib/api";
import type { Chat } from "@/types/group";

jest.mock("@/lib/api", () => ({
  __esModule: true,
  default: { get: jest.fn(), post: jest.fn() },
}));

jest.mock("@/hooks/useChat", () => ({ useChat: jest.fn() }));
jest.mock("@/components/FloatingButtons", () => () => null);
// The catch-up digest (slice 3) has its own tests; here it would add a request.
jest.mock("@/components/groups/CatchUpCard", () => ({
  __esModule: true,
  default: () => null,
  useCatchUp: () => ({ catchUp: null, dismiss: () => undefined }),
}));
jest.mock("@/components/groups/ActDialog", () => () => null);
jest.mock("@/components/groups/AboutChat", () => function AboutChat() { return <div>people and invite links</div>; });
jest.mock("@/components/groups/MessageList", () => function MessageList() { return <div>existing messages</div>; });

const get = jest.mocked(api.get);
const mockUseChat = jest.mocked(useChat);

const chat: Chat = {
  id: 17,
  name: "Rivers & Streets",
  my_username: "maya",
  my_role: "owner",
  rules: [],
  rules_version: 1,
  members: ["maya", "eli"].map((username) => ({
    username,
    role: "member" as const,
    profile_picture_url: null,
    muted_until: null,
    read_up_to: null,
  })),
  muted_until: null,
  mute_rule: null,
  show_receipts: false,
  notify: "all",
  votes_open_to_members: false,
  older_messages_waiting: false,
};

function setup(overrides: Partial<Chat> = {}) {
  mockUseChat.mockReturnValue({
    chat: { ...chat, ...overrides },
    messages: [],
    hasMore: false,
    error: "",
    overview: null,
    toolsError: "",
    revision: 0,
    loading: false,
    refresh: jest.fn(),
    loadOlder: jest.fn(),
  });
  render(<ChatRoom chatId={17} />);
}

beforeEach(() => {
  window.history.replaceState(null, "", "/groups/17");
  get.mockReset();
  mockUseChat.mockReset();
});

describe("ClubRoom through ChatRoom", () => {
  it("puts the post before the existing thread and composer", async () => {
    get.mockResolvedValueOnce({
      data: { post: { id: 42, username: "Maya", text: "The river.", unix_timestamp: 1700000000 } },
    });
    setup({ club_post_id: 42 });
    expect(screen.getByRole("heading", { name: "reading together" })).toBeInTheDocument();
    expect(screen.getByText("2 people · just this club")).toBeInTheDocument();
    const post = await screen.findByText("The river.");
    const thread = screen.getByRole("region", { name: "the thread" });
    expect(post.compareDocumentPosition(thread) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const heading = within(thread).getByRole("heading", { name: "the thread" });
    expect(screen.getByRole("link", { name: "go to the thread" })).toHaveAttribute("href", `#${heading.id}`);
    expect(screen.queryByText("join the thread")).not.toBeInTheDocument();
    expect(within(thread).getByText("existing messages")).toBeInTheDocument();
    expect(within(thread).getByRole("textbox", { name: "Message Rivers & Streets" })).toBeInTheDocument();
    expect(within(thread).getByLabelText(/picture/i)).toHaveAttribute("accept", "image/*");
    expect(within(thread).getByText("replies are visible to the club.")).toBeInTheDocument();
  });

  it("keeps a solo club quiet without repeating the member count", async () => {
    get.mockResolvedValueOnce({
      data: { post: { id: 42, username: "Eli", text: "The river.", unix_timestamp: 1700000000 } },
    });
    setup({ club_post_id: 42, members: chat.members.slice(0, 1) });
    expect(await screen.findByText("The river.")).toBeInTheDocument();
    expect(screen.getByText("just you · just this club")).toBeInTheDocument();
    expect(screen.queryByText(/reading this together/)).not.toBeInTheDocument();
  });

  it("opens the existing club details and returns to the thread", async () => {
    get.mockRejectedValueOnce({ response: { status: 404 } });
    setup({ club_post_id: 42 });
    expect(await screen.findByText("this post isn’t available.")).toBeInTheDocument();
    const toggle = screen.getByRole("button", { name: "who's here" });
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("people and invite links")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "go to the thread" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "back to the thread" }));
    expect(screen.getByText("existing messages")).toBeInTheDocument();
    expect(screen.getByRole("textbox")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "go to the thread" })).toBeInTheDocument();
    expect(get).toHaveBeenCalledTimes(1);
  });

  it.each([undefined, null])("keeps ordinary chats unchanged with club_post_id %s", (clubPostId) => {
    setup(clubPostId === undefined ? {} : { club_post_id: clubPostId });
    expect(screen.getByRole("heading", { name: chat.name })).toHaveClass("keep-case");
    expect(screen.getByText(/not end-to-end encrypted/)).toBeInTheDocument();
    expect(screen.getByText("existing messages")).toBeInTheDocument();
    expect(screen.getByRole("textbox")).toBeInTheDocument();
    expect(screen.queryByText("reading together")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "People, rules and log" }));
    expect(screen.getByText("people and invite links")).toBeInTheDocument();
    expect(get).not.toHaveBeenCalled();
  });
});

describe("ordinary group tabs", () => {
  it("uses roving focus, arrow keys, Home and End with linkable tabs", async () => {
    get.mockResolvedValueOnce({
      data: { current: null, earlier: [], suggestions: [] },
    }).mockResolvedValueOnce({ data: { boards: [] } });
    setup();
    const tabs = within(screen.getByRole("tablist", { name: "group chat" }));
    const chatTab = tabs.getByRole("tab", { name: "chat" });
    const monthTab = tabs.getByRole("tab", { name: "this month" });
    const boardTab = tabs.getByRole("tab", { name: "board" });
    expect(chatTab).toHaveAttribute("aria-selected", "true");
    expect(monthTab).toHaveAttribute("tabindex", "-1");
    chatTab.focus();
    fireEvent.keyDown(chatTab, { key: "ArrowRight" });
    expect(monthTab).toHaveFocus();
    expect(monthTab).toHaveAttribute("aria-selected", "true");
    expect(monthTab).toHaveAttribute("tabindex", "0");
    expect(window.location.search).toBe("?tab=month");
    const panel = screen.getByRole("tabpanel", { name: "this month" });
    expect(monthTab).toHaveAttribute("aria-controls", panel.id);
    expect(within(panel).getByText("existing messages")).toBeInTheDocument();
    expect(within(panel).getByRole("textbox", { name: "Message Rivers & Streets" })).toBeInTheDocument();
    await screen.findByText("nothing on this month yet");
    fireEvent.keyDown(monthTab, { key: "End" });
    expect(boardTab).toHaveFocus();
    expect(window.location.search).toBe("?tab=board");
    await screen.findByText(/no boards yet/);
    expect(screen.queryByText("existing messages")).not.toBeInTheDocument();
    fireEvent.keyDown(boardTab, { key: "ArrowRight" });
    expect(chatTab).toHaveFocus();
    expect(window.location.search).toBe("?tab=chat");
    get.mockResolvedValueOnce({ data: { boards: [] } });
    fireEvent.keyDown(chatTab, { key: "ArrowLeft" });
    expect(boardTab).toHaveFocus();
    await screen.findByText(/no boards yet/);
    fireEvent.keyDown(boardTab, { key: "Home" });
    expect(chatTab).toHaveFocus();
  });

  it("opens a linked board and preserves other query parameters", async () => {
    window.history.replaceState(null, "", "/groups/17?from=inbox&tab=board");
    get.mockResolvedValueOnce({ data: { boards: [] } });
    setup();
    await screen.findByText(/no boards yet/);
    expect(screen.getByRole("tab", { name: "board" })).toHaveAttribute("aria-selected", "true");
    fireEvent.click(screen.getByRole("tab", { name: "chat" }));
    expect(window.location.search).toBe("?from=inbox&tab=chat");
  });

  it("keeps ordinary tabs out of reading clubs", async () => {
    window.history.replaceState(null, "", "/groups/17?tab=board");
    get.mockRejectedValueOnce({ response: { status: 404 } });
    setup({ club_post_id: 42 });
    expect(await screen.findByText("this post isn’t available.")).toBeInTheDocument();
    expect(screen.queryByRole("tablist")).not.toBeInTheDocument();
  });
});
