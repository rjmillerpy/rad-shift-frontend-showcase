export const NOTIFICATION_KINDS = ["like", "repost", "reply", "follow", "message_request"] as const;
export type NotificationKind = (typeof NOTIFICATION_KINDS)[number];

export type NotificationGroup = {
  kind: NotificationKind;
  post_id: number | null;
  actors: string[];
  actor_count: number;
  latest_at: number;
  unread: boolean;
};
