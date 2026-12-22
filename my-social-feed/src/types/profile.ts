import type { MusicLink } from "./music";
import { Post } from "./post";

/** Font names a theme may use (app/profile/constants.PROFILE_FONTS). */
export type ProfileFont = "system" | "serif" | "mono" | "rounded" | "typewriter";

/** A profile's look: four "#RRGGBB" colours and a font name, never CSS. */
export interface ProfileTheme {
  background: string;
  card: string;
  text: string;
  accent: string;
  font: ProfileFont;
}

export interface TopFriend {
  username: string;
  profile_picture_url: string | null;
  /** Days in a row the owner and this friend have replied to, quoted or reposted each other. */
  streak_days?: number;
  /** Still alive, but not yet kept up today (UTC). */
  streak_at_risk?: boolean;
}

export interface Streak {
  days: number;
  at_risk: boolean;
}

/** Earned from what the owner has actually done (app/profile/badges.py). */
export interface Badge {
  id: string;
  emoji: string;
  name: string;
  description: string;
}

export interface Profile {
  username: string;
  /** This account's posts are made by a program. */
  automated?: boolean;
  bio?: string;
  profile_picture_url?: string;
  banner_url?: string | null;
  theme?: ProfileTheme | null;
  top_friends?: TopFriend[];
  /** The owner wrote their own page (HTML and CSS), shown in a locked frame. */
  has_canvas?: boolean;
  /** Days in a row the owner replied, reacted or saved for later. */
  streak?: Streak;
  badges?: Badge[];
  music_links?: MusicLink[];
  profile_song?: MusicLink | null;
  /** Stories up now, and whether the viewer has seen every one. */
  story_count?: number;
  stories_seen?: boolean;
  posts: Post[];
}
