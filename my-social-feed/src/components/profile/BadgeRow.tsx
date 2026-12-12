"use client";
import React from "react";
import type { Badge, Streak } from "@/types/profile";

type Props = Readonly<{ badges: Badge[]; postingStreak?: Streak }>;

/**
 * A profile's badges and posting streak, in the card's own colours. Each
 * badge says what it was for, on hover and to screen readers.
 */
export default function BadgeRow({ badges, postingStreak }: Props) {
  const streak = postingStreak?.days ?? 0;
  if (badges.length === 0 && streak === 0) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 12, alignItems: "center" }}>
      {streak > 0 && (
        <span style={chip} title={postingStreak?.at_risk ? "Hasn't posted yet today (UTC)" : "Posted every day"}>
          🔥 {streak}-day posting streak{postingStreak?.at_risk ? " ⏳" : ""}
        </span>
      )}
      <ul aria-label="Badges" style={{ display: "contents", listStyle: "none" }}>
        {badges.map((badge) => (
          <li key={badge.id} style={chip} title={badge.description} aria-label={`${badge.name}: ${badge.description}`}>
            <span aria-hidden="true">{badge.emoji}</span> {badge.name}
          </li>
        ))}
      </ul>
    </div>
  );
}

const chip: React.CSSProperties = {
  fontSize: 12, padding: "2px 8px", borderRadius: 999,
  border: "1px solid var(--profile-accent)", color: "var(--profile-text)", background: "var(--profile-card)",
};
