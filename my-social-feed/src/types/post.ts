import type { ImageVariants } from "@/lib/imageVariants";

export const REACTION_LABELS = {
  helpful: "helpful",
  good_sources: "good sources",
  fair_point: "fair point",
  made_me_think: "made me think",
  same_question: "same question",
} as const;

export type ReactionKind = keyof typeof REACTION_LABELS;
export type ReactionCounts = Partial<Record<ReactionKind, number>>;

export const REPLY_INTENT_LABELS = {
  asking: "asking",
  adding: "adding",
  pushing_back: "pushing back",
  joking: "joking",
} as const;

export type ReplyIntent = keyof typeof REPLY_INTENT_LABELS;

export type ReplySource =
  | { kind: "link"; url: string; domain: string }
  | { kind: "quote"; text: string };

export interface ReactionResult {
  reactions: ReactionCounts;
  mine: ReactionKind | null;
}

export interface PostReaction {
  username: string;
  kind: ReactionKind;
  note?: string | null;
  created_at: number | string;
}

export interface PostSourceMetadata {
  platform: string;
  name: string;
  url?: string | null;
  label: string;
}

export interface PostLinkCard {
  url: string;
  title?: string | null;
  image?: string | null;
  hostname?: string | null;
  is_video?: boolean;
}

export interface PostMetadata {
  tags?: string[];
  tagged_users?: string[];
  location?: string;
  source?: PostSourceMetadata;
  link_card?: PostLinkCard;
}

export interface QuotedPost {
  id: number;
  username: string;
  text: string;
  content_warning?: string | null;
  ai_label?: AiLabel | null;
  blackpill?: boolean;
}

export interface MediaMetadata {
  duration_seconds?: number | null;
  bitrate?: number | null;
  sample_rate?: number | null;
  dimensions?: { width: number; height: number } | null;
  format?: string;
  type?: "audio" | "video";
}

export interface Post {
  id: number;
  text: string;
  username: string;
  automated?: boolean;
  profile_picture_url?: string | null;
  image_url?: string | null;
  image_urls?: string[];
  image_variants?: ImageVariants | null;
  video_url?: string | null;
  audio_url?: string | null;
  document_urls?: string[] | null;
  post_metadata?: PostMetadata;
  liked_by_me?: boolean;
  reposted_by_me?: boolean;
  is_followed_by_me?: boolean;
  is_me?: boolean;
  reactions?: ReactionCounts;
  my_reaction?: ReactionKind | null;
  likes: number;
  reposts: number;
  shares: number;
  saves: number;
  laughs: number;
  laughed_by_me?: boolean;
  replies_count?: number;
  quotes_count?: number;
  slop_count?: number;
  reposted_by?: string[];
  unix_timestamp: number;
  edited_at?: number | null;
  quote_unavailable?: boolean;
  saved_by_me?: boolean;
  parent_post_id?: number | null;
  reply_intent?: ReplyIntent | null;
  reply_source?: ReplySource | null;
  media_metadata?: MediaMetadata | null;
  quoted_post?: QuotedPost | null;
  content_warning?: string | null;
  community_note?: CommunityNoteSummary | null;
  ai_label?: AiLabel | null;
  blackpill?: boolean;
  zodiac_sign?: string | null;
  widget?: SharedWidget | null;
}

export interface SharedWidget {
  id: number;
  title: string;
  icon_emoji: string | null;
  width: number;
  height: number;
}

export type AiLabel = "author" | "content_credentials" | "moderator";

export type CommunityNoteSummary = {
  id: number;
  text: string;
  source_url: string | null;
};

export interface WidgetInfo {
  id: number;
  title: string;
  description: string | null;
  icon_emoji: string | null;
  category: string;
  language: string;
  author_username: string;
  status: string;
  install_count: number;
  likes: number;
  saves: number;
  rating_avg: number | null;
  default_width: number;
  default_height: number;
  resizable: boolean;
  tags: string[] | null;
  permissions: string[] | null;
}
