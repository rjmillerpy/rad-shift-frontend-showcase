"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import { DEFAULT_THEME, safeTheme, themeProblems } from "@/lib/profileTheme";
import type { Profile, ProfileTheme, TopFriend } from "@/types/profile";
import ProfileShowcase from "@/components/profile/ProfileShowcase";
import ThemeEditor from "./ThemeEditor";
import BannerEditor from "./BannerEditor";
import CanvasEditor from "./CanvasEditor";
import DunkModeToggle from "./DunkModeToggle";
import BirthdateSetting from "./BirthdateSetting";
import MusicEditor from "./MusicEditor";
import StoryComposer from "@/components/stories/StoryComposer";
import TopFriendsEditor from "./TopFriendsEditor";

/**
 * The profile page editor: a theme (colours and a font, never CSS), a banner
 * and Top Friends, with the profile shown live as visitors will see it.
 */
export default function CustomizeProfilePage() {
  const [profile, setProfile] = useState<Profile | null>(null);
  const [theme, setTheme] = useState<ProfileTheme>(DEFAULT_THEME);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [themeMessage, setThemeMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get("/profile/me")
      .then((res) => {
        setProfile(res.data);
        setTheme(safeTheme(res.data.theme));
      })
      .catch((error) => setLoadError(errorDetail(error, "Log in to customize your profile.")));
  }, []);

  async function saveTheme(next: ProfileTheme | null) {
    setSaving(true);
    setThemeMessage(null);
    try {
      const res = await api.put("/profile/me/theme", { theme: next });
      setProfile((prev) => (prev ? { ...prev, theme: res.data.theme } : prev));
      setTheme(safeTheme(res.data.theme));
      setThemeMessage(next ? "Theme saved." : "Back to the default look.");
    } catch (error) {
      setThemeMessage(errorDetail(error, "Couldn't save the theme. Try again."));
    } finally {
      setSaving(false);
    }
  }

  if (loadError) {
    return <main style={{ padding: 20 }}><p>{loadError} <Link href="/login">Log in</Link></p></main>;
  }
  if (!profile) return <main style={{ padding: 20 }}><p>Loading…</p></main>;

  const readable = themeProblems(theme).length === 0;
  const setBanner = (url: string | null) => setProfile({ ...profile, banner_url: url });
  const setFriends = (friends: TopFriend[]) => setProfile({ ...profile, top_friends: friends });

  return (
    <main style={{ maxWidth: 960, margin: "0 auto", padding: 20 }}>
      <p style={{ margin: "0 0 8px" }}><Link href="/profile">← Back to your profile</Link></p>
      <h1 style={{ margin: "0 0 4px", fontSize: 24 }}>Customize your profile</h1>
      <p style={{ margin: "0 0 16px", color: "var(--muted)" }}>
        Visitors see your profile <Link href={`/profile/${encodeURIComponent(profile.username)}`}>like this</Link>. Colours must stay readable.
      </p>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 20, alignItems: "start" }}>
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <ThemeEditor theme={theme} onChange={setTheme} />
          <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
            <button type="button" onClick={() => void saveTheme(theme)} disabled={saving || !readable}>
              {saving ? "Saving…" : "Save theme"}
            </button>
            <button type="button" onClick={() => void saveTheme(null)} disabled={saving}>Use the default look</button>
            {themeMessage && <span role="status" style={{ fontSize: 13 }}>{themeMessage}</span>}
          </div>
          <BannerEditor bannerUrl={profile.banner_url ?? null} onChange={setBanner} />
          <TopFriendsEditor friends={profile.top_friends ?? []} onSaved={setFriends} />
          <MusicEditor onSaved={(links, song) => setProfile({ ...profile, music_links: links, profile_song: song })} />
          <StoryComposer username={profile.username} />
          <DunkModeToggle />
          <BirthdateSetting />
        </div>
        <section aria-label="Preview" style={{ position: "sticky", top: 12 }}>
          <h2 style={{ fontSize: 16, margin: "0 0 8px" }}>Preview</h2>
          <ProfileShowcase profile={{ ...profile, theme }} preview />
        </section>
      </div>
      <div style={{ marginTop: 20 }}>
        <CanvasEditor onSaved={(hasCanvas) => setProfile({ ...profile, has_canvas: hasCanvas })} />
      </div>
    </main>
  );
}
