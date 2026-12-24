import type { Post } from "@/types/post";

/** Group chats, as the backend sends them (app/groups/schema.py). */
export type Role = "owner" | "admin" | "member";
export type ChatRule = { id: string; text: string };
export type ChatKind = "group" | "announce";

export type Audience = {
  chat: string;
  members: number;
  notified: number;
  author: string;
  replies: string;
};

export type ChatSummary = {
  id: number;
  kind?: ChatKind;
  i_post?: boolean;
  name: string;
  member_count: number;
  unread: number;
  notify: string;
  last_message_at: number | null;
  last_message: string | null;
};

export type ChatPreview = {
  chat_id: number;
  kind?: ChatKind;
  chat_kind?: ChatKind;
  name: string;
  member_count: number;
  rules: ChatRule[];
  rules_version: number;
  has_someone_i_blocked: boolean;
  already_in: boolean;
};

export type Invitation = Omit<ChatPreview, "kind"> & {
  id: number;
  kind: "invite" | "revive" | "fork";
  invited_by: string;
};
export type EndedChat = { id: number; name: string; ended_at: number; gone_at: number };

export type Member = {
  username: string;
  profile_picture_url: string | null;
  role: Role;
  poster?: boolean;
  muted_until: number | null;
  read_up_to?: number | null;
};

export type MemberPage = {
  members: Member[];
  next: string | null;
};

export type Chat = {
  id: number;
  kind?: ChatKind;
  member_count?: number;
  i_post?: boolean;
  club_post_id?: number | null;
  name: string;
  my_username: string;
  my_role: Role;
  rules: ChatRule[];
  rules_version: number;
  members: Member[];
  muted_until: number | null;
  mute_rule: string | null;
  show_receipts: boolean;
  notify: "all" | "mentions" | "none";
  votes_open_to_members: boolean;
  older_messages_waiting: boolean;
};

export type ChatReaction = { emoji: string; count: number; mine: boolean; usernames: string[] };

export type ChatTools = {
  channels: boolean;
  threads: boolean;
  polls_events: boolean;
  pins: boolean;
};

export type ChatChannel = {
  id: number;
  name: string;
  archived: boolean;
  pins: number;
};

export type SlowMode = {
  channel_id: number;
  seconds: number;
  until: number | null;
  rule: string;
  my_next_send_at: number | null;
};

export type ChatOverview = {
  tools: ChatTools;
  channels: ChatChannel[];
  main_pins: number;
  slow_modes: SlowMode[];
};

export type ChatThread = {
  replies: number; last_reply_at: number | null;
  closed: boolean; closed_rule: string | null;
};

export type ChatPoll = {
  options: string[];
  closes_at: number;
  closed: boolean;
  cancelled: boolean;
  my_choice: number | null;
  totals: number[] | null;
};

export type Answer = "going" | "maybe" | "cant";

export type ChatEvent = {
  title: string;
  starts_at: number;
  ends_at: number;
  time_zone: string;
  location: string | null;
  changed_at: number | null;
  change_note: "time changed" | "place changed" | "time and place changed" | null;
  cancelled: boolean;
  over: boolean;
  my_answer: Answer | null;
  reconfirm: boolean;
  host_totals: { going: number; maybe: number } | null;
};

export type ChatMessage = {
  id: number;
  kind: "text" | "post" | "system" | "poll" | "event";
  poll?: ChatPoll | null;
  event?: ChatEvent | null;
  state: "ok" | "deleted" | "removed" | "blocked";
  from_before: boolean;
  username: string | null;
  profile_picture_url: string | null;
  mine: boolean;
  text: string | null;
  image_url: string | null;
  post: Post | null;
  removed_rule: string | null;
  reply_to: { id: number; username: string | null; text: string | null } | null;
  reactions: ChatReaction[];
  mentions_me: boolean;
  created_at: number;
  channel_id?: number | null;
  thread_of?: number | null;
  thread?: ChatThread | null;
};

export type InviteLink = { id: number; token: string; expires_at: number; max_uses: number; uses: number };
export type ChatBan = { id: number; username: string; rule: string; expires_at: number | null; awaiting_second_admin: boolean };
export type LogEntry = {
  id: number;
  action: string;
  actor: string | null;
  target: string | null;
  rule: string | null;
  detail: string | null;
  created_at: number;
};
export type ChatVote = {
  id: number;
  kind: "overturn_ban" | "remove_admin";
  target: string;
  status: "open" | "passed" | "failed";
  closes_at: number;
  yes: number | null;
  no: number | null;
  my_vote: boolean | null;
  can_vote: boolean;
};

const RANK: Record<Role, number> = { member: 0, admin: 1, owner: 2 };
export const isAdmin = (role: Role): boolean => RANK[role] > 0;
/** Admins act on members, the owner on anyone else. */
export const outranks = (mine: Role, theirs: Role): boolean => RANK[mine] > RANK[theirs];
