"use client";
import React from "react";
import type { MusicLink } from "@/types/music";

/** Every address a player may load from (backend EMBED_ORIGINS). Anything else is never framed. */
export const EMBED_ORIGINS = [
  "https://open.spotify.com/embed/",
  "https://embed.music.apple.com/",
  "https://www.youtube-nocookie.com/embed/",
  "https://w.soundcloud.com/player/",
  "https://widget.deezer.com/widget/",
  "https://embed.tidal.com/",
  "https://audiomack.com/embed/",
];
// The players are other sites in their own origin: they keep their storage
// and open links in new tabs, and can't touch this page.
export const PLAYER_SANDBOX = "allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation";
const MAX_PLAYER_HEIGHT = 500;

export const isAllowedPlayer = (url: string | null | undefined): url is string =>
  typeof url === "string" && EMBED_ORIGINS.some((origin) => url.startsWith(origin));

const KIND_LABEL: Record<MusicLink["kind"], string> = {
  profile: "Profile", artist: "Artist", track: "Track", album: "Album", playlist: "Playlist", podcast: "Podcast",
};

/** The service's own player for one track, album or playlist. */
export function MusicPlayer({ link, title }: Readonly<{ link: MusicLink; title: string }>) {
  if (!isAllowedPlayer(link.embed_url)) return null;
  return (
    <iframe src={link.embed_url} title={title} loading="lazy" sandbox={PLAYER_SANDBOX}
      allow="autoplay; encrypted-media; clipboard-write; fullscreen; picture-in-picture"
      referrerPolicy="strict-origin-when-cross-origin"
      style={{ width: "100%", height: Math.min(Math.max(link.embed_height, 80), MAX_PLAYER_HEIGHT), border: 0, borderRadius: 12, display: "block" }} />
  );
}

type Props = Readonly<{ links: MusicLink[]; song: MusicLink | null | undefined; username: string }>;

/** The profile's song (played only when the visitor presses play in it) and chips for every music link. */
export default function MusicLinks({ links, song, username }: Props) {
  if (links.length === 0 && !song) return null;
  return (
    <section aria-label={`${username}'s music`} style={{ marginTop: 12 }}>
      {song && (
        <div style={{ marginBottom: 8 }}>
          <MusicPlayer link={song} title={`${username}'s profile song on ${song.service_name}`} />
        </div>
      )}
      {links.length > 0 && (
        <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexWrap: "wrap", gap: 6 }}>
          {links.map((link) => (
            <li key={link.url}>
              <a href={link.url} target="_blank" rel="noopener noreferrer nofollow ugc"
                style={{ display: "inline-block", padding: "3px 10px", borderRadius: 999, fontSize: 13, textDecoration: "none", border: "1px solid var(--profile-accent)", color: "var(--profile-text)", background: "var(--profile-card)" }}>
                ♫ <span className="keep-case">{link.service_name}</span> · {KIND_LABEL[link.kind]}
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
