"use client";
import React, { useMemo, useState } from "react";
import Link from "next/link";
import ModeShell, { type ModeTheme } from "@/components/feedMode/ModeShell";
import SafePost from "@/components/feedMode/SafePost";
import { localDay } from "@/components/feedMode/seeded";
import { useFeed, type FeedTab } from "@/hooks/useFeed";
import { usePostInteractions } from "@/hooks/usePostInteractions";
import { PAGE_SIZE } from "@/lib/constants";
import { DRAW_FROM, drawSpread, type TarotCard } from "./spread";

const GOLD = "#d8b45a";
const THEME: ModeTheme = {
  background: "#1b1030", text: "#f1e8ff", muted: "#b9a6d8", border: "#4b3474",
  activeBackground: GOLD, activeText: "#1b1030", font: "Georgia, serif",
};
const CARD: React.CSSProperties = {
  flex: "1 1 220px", maxWidth: 320, minHeight: 380, borderRadius: 14, border: `2px solid ${GOLD}`,
  padding: 18, boxSizing: "border-box", display: "flex", flexDirection: "column",
};

/** The feed as a daily three-card tarot spread (product roadmap Phase 5). */
export default function TarotPage() {
  const [tab, setTab] = useState<FeedTab>("algo");
  const feed = useFeed(tab, Math.max(PAGE_SIZE, DRAW_FROM));
  const interactions = usePostInteractions(feed.setPosts);
  const today = useMemo(() => localDay(new Date()), []);
  const spread = useMemo(() => drawSpread(feed.posts, today), [feed.posts, today]);
  const [turned, setTurned] = useState<ReadonlySet<string>>(new Set());

  const changeTab = (t: FeedTab) => { setTab(t); setTurned(new Set()); };
  const turn = (card: TarotCard) => setTurned((prev) => new Set(prev).add(card.position));

  return (
    <ModeShell title="Tarot" theme={THEME} tab={tab} onTabChange={changeTab} feed={feed} settingsPath="/settings/algo"
      loadingText="Shuffling the deck…" emptyText="The cards are silent today." hideLoadMore maxWidth={1040}
      subtitle={<div style={{ fontSize: 13, color: THEME.muted, marginTop: 6 }}>Today&apos;s spread, drawn at random from your feed. For fun, not fortune.</div>}>
      <div data-testid="tarot-spread" style={{ display: "flex", gap: 20, flexWrap: "wrap", justifyContent: "center" }}>
        {spread.map((card, i) => {
          const { post } = card;
          if (!turned.has(card.position)) {
            return (
              <button key={card.position} type="button" onClick={() => turn(card)} aria-label={`Turn over the ${card.position} card`}
                style={{ ...CARD, cursor: "pointer", alignItems: "center", justifyContent: "center", color: GOLD, fontFamily: "inherit",
                  background: "repeating-linear-gradient(45deg, #2a1a4a, #2a1a4a 10px, #321f58 10px, #321f58 20px)" }}>
                <span aria-hidden="true" style={{ fontSize: 46 }}>✶</span>
                <span style={{ fontSize: 18, marginTop: 12 }}>{card.position}</span>
              </button>
            );
          }
          return (
            <article key={card.position} data-testid={`tarot-${card.position.toLowerCase()}`} style={{ ...CARD, background: "#f6efe0", color: "#2a1a4a" }}>
              <div style={{ textAlign: "center", fontSize: 12, letterSpacing: 2, textTransform: "uppercase", color: "#7a5c1e" }}>{card.position}</div>
              <h2 style={{ textAlign: "center", margin: "6px 0 12px", fontSize: 22 }}>{card.arcana}</h2>
              <SafePost post={post} index={i} interactions={interactions} coverBackground="#eadfc8">
                <p style={{ margin: "0 0 8px", lineHeight: 1.5, whiteSpace: "pre-wrap", flex: 1 }}>{post.text}</p>
                <div style={{ fontSize: 13, fontStyle: "italic" }}>
                  — <Link href={`/profile/${post.username}`} style={{ color: "#4b3474" }}>@{post.username}</Link>
                </div>
              </SafePost>
            </article>
          );
        })}
      </div>
    </ModeShell>
  );
}
