export const NOTIFICATION_KINDS = [
  "like",
  "repost",
  "reply",
  "follow",
  "message_request",
  "chat_invite",
  "chat_mention",
  "chat_event",
] as const;

/** These notices always arrive, independently of notification settings. */
export type NoticeKind = "moderation" | "chat_action";

export type NotificationKind =
  | (typeof NOTIFICATION_KINDS)[number]
  | "reaction";

export type NotificationGroup = {
  kind: NotificationKind | NoticeKind;
  post_id: number | null;
  group_chat_id?: number | null;
  group_chat_name?: string | null;
  actors: string[];
  actor_count: number;
  latest_at: number;
  unread: boolean;
};
