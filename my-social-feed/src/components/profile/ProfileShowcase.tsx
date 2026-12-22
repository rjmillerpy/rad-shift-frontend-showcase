"use client";
import React from "react";
import ReportButton from "@/components/ReportButton";
import { themeVariables } from "@/lib/profileTheme";
import type { Profile } from "@/types/profile";
import StoryRing from "@/components/stories/StoryRing";
import BadgeRow from "./BadgeRow";
import MusicLinks from "./MusicLinks";
import ProfileCanvas from "./ProfileCanvas";
import TopFriendsGrid from "./TopFriendsGrid";

// Hex-shaped avatar clip used across the profile pages.
const HEX_CLIP = "polygon(50% 0%, 90% 20%, 100% 60%, 75% 100%, 25% 100%, 0% 60%, 10% 20%)";

type Props = Readonly<{
  profile: Pick<Profile, "username" | "bio" | "profile_picture_url" | "banner_url" | "theme" | "top_friends" | "has_canvas" | "streak" | "badges" | "music_links" | "profile_song" | "story_count" | "stories_seen">;
  /** The editor's live preview: no report buttons, friends not linked. */
  preview?: boolean;
  children?: React.ReactNode;
}>;

/**
 * The top of a profile in its owner's theme: banner, picture, name, bio and
 * Top Friends on a card over the page colour. The theme arrives as CSS
 * variables built only from checked "#RRGGBB" values and named fonts. Under
 * the card, the owner's own page if they made one (ProfileCanvas).
 */
export default function ProfileShowcase({ profile, preview = false, children }: Props) {
  return (
    <div data-testid="profile-showcase" style={{ ...themeVariables(profile.theme), background: "var(--profile-bg)", padding: 12, borderRadius: 12, fontFamily: "var(--profile-font)" }}>
      <div style={{ background: "var(--profile-card)", color: "var(--profile-text)", borderRadius: 10, overflow: "hidden", border: "2px solid var(--profile-accent)" }}>
        {profile.banner_url && (
          <img src={profile.banner_url} alt={`${profile.username}'s banner`}
            style={{ display: "block", width: "100%", aspectRatio: "3 / 1", objectFit: "cover" }} />
        )}
        <div style={{ padding: 16 }}>
          <div style={{ display: "flex", gap: 16, alignItems: "center", flexWrap: "wrap" }}>
            {profile.profile_picture_url && (
              <img src={profile.profile_picture_url} alt={`${profile.username}'s picture`} width={120} height={120}
                style={{ width: 120, height: 120, objectFit: "cover", clipPath: HEX_CLIP, marginTop: profile.banner_url ? -48 : 0 }} />
            )}
            <h2 className="keep-case" style={{ margin: 0, color: "var(--profile-accent)", overflowWrap: "anywhere" }}>{profile.username}</h2>
            {!preview && <StoryRing username={profile.username} count={profile.story_count ?? 0} seen={profile.stories_seen ?? false} />}
          </div>
          <p style={{ whiteSpace: "pre-wrap", margin: "12px 0 0" }}>{profile.bio ? <span className="keep-case">{profile.bio}</span> : "No bio yet."}</p>
          <BadgeRow badges={profile.badges ?? []} streak={profile.streak} />
          <MusicLinks links={profile.music_links ?? []} song={profile.profile_song} username={profile.username} />
          <TopFriendsGrid friends={profile.top_friends ?? []} linked={!preview} />
          {!preview && (profile.profile_picture_url || profile.banner_url) && (
            <div style={{ display: "flex", gap: 12, marginTop: 12, flexWrap: "wrap" }}>
              {profile.profile_picture_url && (
                <ReportButton endpoint={`/profile/${encodeURIComponent(profile.username)}/report-picture`} subject="profile picture" />
              )}
              {profile.banner_url && (
                <ReportButton endpoint={`/profile/${encodeURIComponent(profile.username)}/report-banner`} subject="profile banner" />
              )}
            </div>
          )}
          {children}
        </div>
      </div>
      {!preview && profile.has_canvas && <ProfileCanvas username={profile.username} />}
    </div>
  );
}
