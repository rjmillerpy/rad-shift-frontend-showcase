/** A music link as the server rebuilt it (backend app/profile/music.py). */
export interface MusicLink {
  service: string;
  service_name: string;
  kind: "profile" | "artist" | "track" | "album" | "playlist" | "podcast";
  url: string;
  /** The service's own player, or null when it has none (a chip only). */
  embed_url: string | null;
  embed_height: number;
}
