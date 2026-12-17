export const NOTIFICATION_KINDS = ["like", "repost", "reply", "follow", "message_request", "chat_invite", "chat_mention"] as const;
/** What a moderator or a chat's admins did to you: always delivered, so not in the settings. */
export type NoticeKind = "moderation" | "chat_action";
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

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
