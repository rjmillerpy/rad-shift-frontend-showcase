"use client";
import React from "react";
import type { Badge, Streak } from "@/types/profile";

type Props = Readonly<{ badges: Badge[]; streak?: Streak }>;

/**
 * A profile's badges and streak (days in a row the owner replied, reacted
 * or saved for later), in the card's own colours. Each badge says what it
 * was for, on hover and to screen readers.
 */
export default function BadgeRow({ badges, streak }: Props) {
  const days = streak?.days ?? 0;
  if (badges.length === 0 && days === 0) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 12, alignItems: "center" }}>
      {days > 0 && (
        <span style={chip} title={streak?.at_risk ? "nothing yet today" : "replied, reacted or saved every day"}>
          🔥 {days}-day streak{streak?.at_risk ? " ⏳" : ""}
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
