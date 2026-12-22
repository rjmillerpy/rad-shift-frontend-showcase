import type { ImageVariants } from "@/lib/imageVariants";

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
  // When true, ``image`` is a thumbnail and the source link points to a video.
  // The card renders a centered play-button overlay over the thumbnail.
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
  // The quoted post's own safety labels (backend serializer.build_quoted_post).
  content_warning?: string | null;
  ai_label?: AiLabel | null;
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
  /** The author's posts are made by a program. */
  automated?: boolean;
  profile_picture_url?: string | null;
  image_url?: string | null;
  image_urls?: string[];
  /** Every width each image is available at (lib/imageVariants.ts). */
  image_variants?: ImageVariants | null;
  video_url?: string | null;
  audio_url?: string | null;
  document_urls?: string[] | null;
  post_metadata?: PostMetadata;
  liked_by_me?: boolean;
  reposted_by_me?: boolean;
  is_followed_by_me?: boolean;
  is_me?: boolean;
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
  media_metadata?: MediaMetadata | null;
  quoted_post?: QuotedPost | null;
  // Shown in place of the post until the reader chooses to see it.
  content_warning?: string | null;
  // The community note shown under the post, once raters who usually
  // disagree both found it helpful (backend app/community_notes/).
  community_note?: CommunityNoteSummary | null;
  // Why the post is labelled AI-generated, or null (backend posts.ai_label).
  ai_label?: AiLabel | null;
  // The sign the author chose to show in the Astrology mode, or null (backend users.zodiac_sign).
  zodiac_sign?: string | null;
  // A store widget shared in the post, played inside it (backend posts.widget_id).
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
  category: string;
  language: string;
  icon_emoji: string | null;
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
