"use client";
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import ModeShell, { type ModeTheme } from "@/components/feedMode/ModeShell";
import SafePost from "@/components/feedMode/SafePost";
import { useFeed, type FeedTab } from "@/hooks/useFeed";
import { usePostInteractions } from "@/hooks/usePostInteractions";
import { PAGE_SIZE } from "@/lib/constants";
import { GALLERY_CELL_SIZES, srcSetFor } from "@/lib/imageVariants";
import { cardFace, needsMore, nextCard, previousCard } from "./cards";

const FELT = "#0f5132";
const THEME: ModeTheme = {
  background: FELT, text: "#f4f1e8", muted: "#b9d3c4", border: "#2f7a55",
  activeBackground: "#f4f1e8", activeText: FELT,
};

function Corner({ rank, suit, color, flip = false }: { rank: string; suit: string; color: string; flip?: boolean }) {
  return (
    <div aria-hidden="true" style={{ position: "absolute", [flip ? "bottom" : "top"]: 10, [flip ? "right" : "left"]: 12, color, textAlign: "center", lineHeight: 1, fontWeight: "bold", transform: flip ? "rotate(180deg)" : undefined }}>
      <div style={{ fontSize: 22 }}>{rank}</div>
      <div style={{ fontSize: 20 }}>{suit}</div>
    </div>
  );
}

/** The feed as a deck of playing cards, one post per card (product roadmap Phase 5). */
export default function DeckPage() {
  const [tab, setTab] = useState<FeedTab>("algo");
  const feed = useFeed(tab, PAGE_SIZE);
  const interactions = usePostInteractions(feed.setPosts);
  const [index, setIndex] = useState(0);
  const { posts, hasMore, loadMore } = feed;

  const changeTab = (t: FeedTab) => { setTab(t); setIndex(0); };
  const next = useCallback(() => setIndex((i) => nextCard(i, posts.length)), [posts.length]);
  const previous = useCallback(() => setIndex((i) => previousCard(i)), []);

  useEffect(() => {
    if (needsMore(index, posts.length, hasMore)) loadMore();
  }, [index, posts.length, hasMore, loadMore]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest("input, textarea, select")) return;
      if (e.key === "ArrowRight") next();
      if (e.key === "ArrowLeft") previous();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, previous]);

  const post = posts[Math.min(index, posts.length - 1)];
  const face = post ? cardFace(post) : null;
  const picture = post ? post.image_urls?.[0] || post.image_url : null;
  const ink = face?.red ? "#b3261e" : "#1b1b1b";
  const button: React.CSSProperties = { padding: "10px 20px", borderRadius: 8, border: "1px solid #f4f1e8", background: "transparent", color: "#f4f1e8", cursor: "pointer", fontSize: 15 };

  return (
    <ModeShell title="Deck of Cards" theme={THEME} tab={tab} onTabChange={changeTab} feed={feed} settingsPath="/settings/algo"
      loadingText="Shuffling…" emptyText="The deck is empty." maxWidth={640} hideLoadMore>
      {post && face && (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
          <article data-testid="deck-card" aria-label={`${face.rank} of ${face.suit}, post by ${post.username}`} style={{
            position: "relative", width: "100%", maxWidth: 380, minHeight: 480, background: "#fffdf7", color: "#1b1b1b",
            borderRadius: 18, boxShadow: "0 12px 30px rgba(0,0,0,0.45)", padding: "64px 28px 64px", boxSizing: "border-box",
          }}>
            <Corner rank={face.rank} suit={face.suit} color={ink} />
            <Corner rank={face.rank} suit={face.suit} color={ink} flip />
            <SafePost post={post} index={index} interactions={interactions} coverBackground="#efe9da">
              {picture && (
                <img src={picture} srcSet={srcSetFor(post.image_variants, picture)} sizes={GALLERY_CELL_SIZES} alt=""
                  style={{ width: "100%", maxHeight: 220, objectFit: "cover", borderRadius: 8, marginBottom: 10 }} />
              )}
              <p style={{ margin: "0 0 10px", fontSize: 17, lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{post.text}</p>
              <div style={{ fontSize: 13, color: "#555" }}>
                <Link href={`/profile/${post.username}`} style={{ color: ink }}>@{post.username}</Link>
              </div>
            </SafePost>
          </article>
          <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
            <button type="button" onClick={previous} disabled={index === 0} style={{ ...button, opacity: index === 0 ? 0.4 : 1 }}>← Previous</button>
            <span data-testid="deck-position" style={{ fontSize: 13 }}>{Math.min(index, posts.length - 1) + 1} of {posts.length}{hasMore ? "+" : ""}</span>
            <button type="button" onClick={next} disabled={index >= posts.length - 1} style={{ ...button, opacity: index >= posts.length - 1 ? 0.4 : 1 }}>Draw next →</button>
          </div>
        </div>
      )}
    </ModeShell>
  );
}
