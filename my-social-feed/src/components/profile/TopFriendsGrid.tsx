"use client";
import React from "react";
import Link from "next/link";
import type { TopFriend } from "@/types/profile";

/**
 * Up to eight friends, each a picture and name linking to their profile. A
 * missing picture shows the initial in the card colour on the accent, a pair
 * every saved theme keeps at 3:1 contrast or more. A streak with the owner
 * shows as 🔥 and its days, with ⏳ while today's part isn't done yet.
 */
function TopFriendsGrid({ friends, linked = true }: Readonly<{ friends: TopFriend[]; linked?: boolean }>) {
  if (friends.length === 0) return null;
  return (
    <section aria-label="Top Friends" style={{ marginTop: 16 }}>
      <h3 style={{ margin: "0 0 8px", fontSize: 16, color: "var(--profile-accent)" }}>Top Friends</h3>
      <ol style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(76px, 1fr))", gap: 10 }}>
        {friends.map((friend) => {
          const face = (
            <>
              {friend.profile_picture_url ? (
                <img src={friend.profile_picture_url} alt="" width={64} height={64}
                  style={{ width: 64, height: 64, objectFit: "cover", borderRadius: 8, display: "block", margin: "0 auto" }} />
              ) : (
                <span aria-hidden="true" className="keep-case" style={{ width: 64, height: 64, borderRadius: 8, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto", background: "var(--profile-accent)", color: "var(--profile-card)", fontSize: 28, fontWeight: 700 }}>
                  {friend.username.charAt(0).toUpperCase()}
                </span>
              )}
              <span className="keep-case" style={{ display: "block", marginTop: 4, fontSize: 12, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {friend.username}
              </span>
              {(friend.streak_days ?? 0) > 0 && (
                <span style={{ display: "block", fontSize: 12 }}
                  aria-label={`${friend.streak_days}-day streak${friend.streak_at_risk ? ", not kept up today yet" : ""}`}>
                  🔥{friend.streak_days}{friend.streak_at_risk ? "⏳" : ""}
                </span>
              )}
            </>
          );
          return (
            <li key={friend.username} style={{ textAlign: "center", minWidth: 0 }}>
              {linked ? (
                <Link href={`/profile/${encodeURIComponent(friend.username)}`} style={{ color: "var(--profile-text)", textDecoration: "none" }}>
                  {face}
                </Link>
              ) : face}
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export default React.memo(TopFriendsGrid);
