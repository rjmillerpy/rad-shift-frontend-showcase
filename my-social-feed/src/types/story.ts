import type { SharedWidget } from "./post";

/** A story (backend app/stories): up for a day after it's posted. */
export interface Story {
  id: number;
  username: string;
  text: string | null;
  background: string;
  background_color: string;
  image_url: string | null;
  widget: SharedWidget | null;
  created_at: number;
  expires_at: number;
  seen: boolean;
  is_mine: boolean;
}

export const STORY_BACKGROUNDS: Record<string, string> = {
  midnight: "#1d1b4f",
  plum: "#6b1f63",
  ember: "#9a2d12",
  forest: "#1f5c35",
  ocean: "#0b4f7c",
  slate: "#33404f",
  berry: "#8c1c4a",
  ink: "#111111",
};
