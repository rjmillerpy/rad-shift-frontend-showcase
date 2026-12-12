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
}

export interface Profile {
  username: string;
  bio?: string;
  profile_picture_url?: string;
  banner_url?: string | null;
  theme?: ProfileTheme | null;
  top_friends?: TopFriend[];
  /** The owner wrote their own page (HTML and CSS), shown in a locked frame. */
  has_canvas?: boolean;
  posts: Post[];
}
