import type { Chat, ChatMessage } from "@/types/group";

export const SITE_RULES = {
  principle: "Opinions are never a reason to act, however unpopular.",
  rules: [{ key: "spam", title: "Spam", text: "Bulk posting." }, { key: "threats", title: "Threats", text: "Threatening people." }],
};

export const person = (username: string, role: "owner" | "admin" | "member" = "member", extra = {}) => ({
  username, role, profile_picture_url: null, muted_until: null, read_up_to: null, ...extra,
});

export const chatOf = (extra: Partial<Chat> = {}): Chat => ({
  id: 7, name: "pier", my_username: "ann", my_role: "owner", rules: [{ id: "ab12", text: "No spoilers" }], rules_version: 1,
  members: [person("ann", "owner"), person("ben", "admin"), person("cyd")],
  muted_until: null, mute_rule: null, show_receipts: false, notify: "all", votes_open_to_members: false, older_messages_waiting: false,
  ...extra,
});

export const messageOf = (extra: Partial<ChatMessage> = {}): ChatMessage => ({
  id: 5, kind: "text", state: "ok", from_before: false, username: "cyd", profile_picture_url: null, mine: false, text: "hello",
  image_url: null, post: null, removed_rule: null, reply_to: null, reactions: [], mentions_me: false, created_at: 1_797_000_000,
  ...extra,
});

/** Serves a response per URL; anything else answers with the site's rules. */
export const serve = (get: jest.Mock, routes: Record<string, unknown>) =>
  get.mockImplementation((url: string) => Promise.resolve({ data: routes[url] ?? SITE_RULES }));
export const refusal = (detail: string, status = 403) => ({ response: { status, data: { detail } } });
