export type ConversationDevice = { id: number; public_key: string; created_at: number; mine: boolean };

export type Conversation = {
  id: number;
  me_id: number;
  username: string;
  profile_picture_url: string | null;
  status: "active" | "request";
  requested_by_me: boolean;
  last_message_at: number | null;
  unread: number;
  devices: ConversationDevice[];
};
