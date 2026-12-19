"use client";
import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import { MusicPlayer } from "@/components/profile/MusicLinks";
import type { MusicLink } from "@/types/music";

export const MAX_MUSIC_LINKS = 12;
export const SERVICES_HINT =
  "Spotify, Apple Music, YouTube Music, SoundCloud, Deezer, Tidal, Amazon Music, Bandcamp, Audiomack, Pandora or Last.fm";

type Props = Readonly<{ onSaved: (links: MusicLink[], song: MusicLink | null) => void }>;

/**
 * Paste links to your music: your profiles, artists you love, tracks, albums
 * and playlists. Each is checked as you add it. One track, album or playlist
 * can be your profile song, played by that service's own player.
 */
export default function MusicEditor({ onSaved }: Props) {
  const [links, setLinks] = useState<MusicLink[]>([]);
  const [song, setSong] = useState<MusicLink | null>(null);
  const [draft, setDraft] = useState("");
  const [songDraft, setSongDraft] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    api.get("/profile/me/music")
      .then((res) => { setLinks(res.data?.links ?? []); setSong(res.data?.song ?? null); })
      .catch(() => setStatus("Couldn't load your music links."));
  }, []);

  const check = async (url: string): Promise<MusicLink | null> => {
    try {
      return (await api.post("/profile/me/music/check", { url })).data;
    } catch (err) {
      setStatus(errorDetail(err, `That isn't a link we know. Try ${SERVICES_HINT}.`));
      return null;
    }
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const link = await check(draft.trim());
    if (!link) return;
    if (links.some((l) => l.url === link.url)) { setStatus("That link is already there."); return; }
    setLinks([...links, link]);
    setDraft("");
    setStatus(`Added ${link.service_name}. Save to keep it.`);
  };

  const pickSong = async () => {
    const link = await check(songDraft.trim());
    if (!link) return;
    if (!link.embed_url) { setStatus(`${link.service_name} has no player we can show. Pick a track, album or playlist on another service.`); return; }
    setSong(link);
    setSongDraft("");
    setStatus("Song picked. Save to keep it.");
  };

  const save = async () => {
    try {
      const res = await api.put("/profile/me/music", { links: links.map((l) => l.url), song: song?.url ?? null });
      setLinks(res.data.links);
      setSong(res.data.song);
      onSaved(res.data.links, res.data.song);
      setStatus("Music saved.");
    } catch (err) {
      setStatus(errorDetail(err, "Couldn't save your music."));
    }
  };

  return (
    <section aria-label="Music" style={{ border: "1px solid #ccd", borderRadius: 8, padding: 12, display: "grid", gap: 10 }}>
      <h2 style={{ margin: 0, fontSize: 16 }}>Music</h2>
      <p style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>Link your {SERVICES_HINT}: profiles, artists, tracks, albums or playlists.</p>
      <form onSubmit={add} style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <label style={{ flex: 1, minWidth: 200, display: "grid", gap: 4, fontSize: 14 }}>
          Music link
          <input type="text" inputMode="url" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="https://open.spotify.com/…" />
        </label>
        <button type="submit" disabled={!draft.trim() || links.length >= MAX_MUSIC_LINKS} style={{ alignSelf: "end" }}>Add link</button>
      </form>
      {links.length > 0 && (
        <ul style={{ margin: 0, paddingLeft: 18, fontSize: 14 }}>
          {links.map((link) => (
            <li key={link.url}>
              {link.service_name} · {link.kind}{" "}
              <button type="button" aria-label={`Remove ${link.service_name} ${link.kind} link`}
                onClick={() => setLinks(links.filter((l) => l.url !== link.url))}>Remove</button>
            </li>
          ))}
        </ul>
      )}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        <label style={{ flex: 1, minWidth: 200, display: "grid", gap: 4, fontSize: 14 }}>
          Profile song (a track, album or playlist)
          <input type="text" inputMode="url" value={songDraft} onChange={(e) => setSongDraft(e.target.value)} placeholder="https://music.apple.com/…" />
        </label>
        <button type="button" onClick={() => void pickSong()} disabled={!songDraft.trim()} style={{ alignSelf: "end" }}>Use as song</button>
      </div>
      {song && (
        <div style={{ display: "grid", gap: 6 }}>
          <MusicPlayer link={song} title={`Your profile song on ${song.service_name}`} />
          <button type="button" onClick={() => setSong(null)} style={{ justifySelf: "start" }}>No profile song</button>
        </div>
      )}
      <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
        <button type="button" onClick={() => void save()}>Save music</button>
        <span role="status" style={{ fontSize: 13 }}>{status}</span>
      </div>
    </section>
  );
}
