"use client";
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import ModeShell, { type ModeTheme } from "@/components/feedMode/ModeShell";
import SafePost from "@/components/feedMode/SafePost";
import { useFeed, type FeedTab } from "@/hooks/useFeed";
import { usePostInteractions } from "@/hooks/usePostInteractions";
import { PAGE_SIZE } from "@/lib/constants";
import { REST_EVERY, back, deeper, lurker, needsDigging, roomName, stepAt } from "./rooms";

const TORCH = "#f0a848";
const THEME: ModeTheme = {
  background: "#121014", text: "#e9e2d4", muted: "#9a8f80", border: "#3d3540",
  activeBackground: TORCH, activeText: "#121014", font: "Georgia, serif",
};
const ROOM: React.CSSProperties = {
  maxWidth: 620, margin: "0 auto", padding: 22, borderRadius: 10, border: "3px solid #3d3540",
  background: "radial-gradient(circle at 50% 0%, #2a2228 0%, #17141a 70%)", boxShadow: "inset 0 0 40px rgba(0,0,0,0.8)",
};

/** The feed as a dungeon, one post per room, with safe rooms that offer the way out (product roadmap Phase 5). */
export default function DungeonPage() {
  const [tab, setTab] = useState<FeedTab>("algo");
  const feed = useFeed(tab, PAGE_SIZE);
  const interactions = usePostInteractions(feed.setPosts);
  const [step, setStep] = useState(0);
  const { posts, hasMore, loadMore } = feed;

  const goDeeper = useCallback(() => setStep((s) => deeper(s, posts.length)), [posts.length]);
  const goBack = useCallback(() => setStep((s) => back(s)), []);

  useEffect(() => {
    if (needsDigging(step, posts.length, hasMore)) loadMore();
  }, [step, posts.length, hasMore, loadMore]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest("input, textarea, select")) return;
      if (e.key === "ArrowDown" || e.key === "ArrowRight") goDeeper();
      if (e.key === "ArrowUp" || e.key === "ArrowLeft") goBack();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goDeeper, goBack]);

  const here = stepAt(step);
  const post = here.kind === "room" ? posts[Math.min(here.postIndex, posts.length - 1)] : undefined;
  const depth = here.kind === "room" ? Math.min(here.postIndex, posts.length - 1) + 1 : here.read;
  const button: React.CSSProperties = { padding: "10px 20px", borderRadius: 8, border: `1px solid ${TORCH}`, background: "transparent", color: TORCH, cursor: "pointer", fontSize: 15, fontFamily: "inherit" };

  return (
    <ModeShell title="Doomscroll Dungeon" theme={THEME} tab={tab} onTabChange={(t) => { setTab(t); setStep(0); }} feed={feed} settingsPath="/settings/algo"
      loadingText="Lighting a torch…" emptyText="The dungeon is empty. Go outside." hideLoadMore maxWidth={760}
      subtitle={<div style={{ fontSize: 13, color: THEME.muted, marginTop: 6 }}>One post per room. Every {REST_EVERY} rooms, a safe room and the way out.</div>}>
      <div data-testid="dungeon-depth" style={{ textAlign: "center", color: THEME.muted, marginBottom: 12 }}>Depth {depth}</div>
      {here.kind === "rest" ? (
        <section data-testid="safe-room" aria-label="Safe room" style={{ ...ROOM, textAlign: "center" }}>
          <div aria-hidden="true" style={{ fontSize: 44 }}>🔥</div>
          <h2 style={{ margin: "8px 0", color: TORCH }}>A safe room</h2>
          <p style={{ lineHeight: 1.6 }}>You&apos;ve read {here.read} posts on the way down. The campfire is warm. This is a good place to stop.</p>
          <Link href="/" style={{ ...button, display: "inline-block", textDecoration: "none", marginTop: 6 }}>Leave the dungeon</Link>
        </section>
      ) : post ? (
        <section data-testid="dungeon-room" aria-label={roomName(post.id)} style={ROOM}>
          <h2 style={{ margin: "0 0 4px", color: TORCH, fontSize: 22 }}>{roomName(post.id)}</h2>
          {lurker(post) && <p style={{ margin: "0 0 10px", fontStyle: "italic", color: "#b7d36a" }}>{lurker(post)}</p>}
          <p style={{ margin: "0 0 12px", fontSize: 13, color: THEME.muted }}>
            Scratched into the wall by <Link href={`/profile/${post.username}`} style={{ color: TORCH }}>@{post.username}</Link>:
          </p>
          <SafePost post={post} index={depth - 1} interactions={interactions} coverBackground="#241f26">
            <p style={{ margin: "0 0 10px", lineHeight: 1.6, whiteSpace: "pre-wrap" }}>{post.text}</p>
          </SafePost>
        </section>
      ) : null}
      <div style={{ display: "flex", justifyContent: "center", gap: 12, marginTop: 18 }}>
        <button type="button" onClick={goBack} disabled={step === 0} style={button}>Back up</button>
        <button type="button" onClick={goDeeper} style={button}>Go deeper</button>
      </div>
    </ModeShell>
  );
}
