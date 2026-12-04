"use client";
import React, { useMemo, useState } from "react";
import Link from "next/link";
import ModeShell, { type ModeTheme } from "@/components/feedMode/ModeShell";
import SafePost from "@/components/feedMode/SafePost";
import { useFeed, type FeedTab } from "@/hooks/useFeed";
import { usePostInteractions } from "@/hooks/usePostInteractions";
import { PAGE_SIZE } from "@/lib/constants";
import { glyphOf, speciesOf, stageOf } from "./plants";

const THEME: ModeTheme = {
  background: "#e4efd9", text: "#22331b", muted: "#5b6f4f", border: "#9db58a",
  activeBackground: "#2f5a2a", activeText: "#f2f8ec", font: "Georgia, serif",
};
const SOIL = "repeating-linear-gradient(0deg, #6b4a2f 0 6px, #5d3f27 6px 12px)";

/** The feed as a garden: posts are plants that grow as people take to them (product roadmap Phase 5). */
export default function GardenPage() {
  const [tab, setTab] = useState<FeedTab>("algo");
  const feed = useFeed(tab, PAGE_SIZE);
  const interactions = usePostInteractions(feed.setPosts);
  const now = useMemo(() => Math.floor(Date.now() / 1000), []);
  const [openId, setOpenId] = useState<number | null>(null);
  const openIndex = feed.posts.findIndex((p) => p.id === openId);
  const open = openIndex >= 0 ? feed.posts[openIndex] : null;

  return (
    <ModeShell title="Garden" theme={THEME} tab={tab} onTabChange={(t) => { setTab(t); setOpenId(null); }} feed={feed} settingsPath="/settings/algo"
      loadingText="Turning the soil…" emptyText="Nothing planted yet."
      subtitle={<div style={{ fontSize: 13, color: THEME.muted, marginTop: 6 }}>Every post is a plant. Likes, reposts, saves and replies help it grow.</div>}>
      <div data-testid="garden-bed" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(96px, 1fr))", gap: 10, padding: 14, background: SOIL, borderRadius: 10, border: "6px solid #4a3220" }}>
        {feed.posts.map((post) => {
          const species = speciesOf(post.id);
          const stage = stageOf(post, now);
          const label = `${species.name}, ${stage.toLowerCase()}, planted by @${post.username}`;
          return (
            <button key={post.id} type="button" data-testid={`plant-${post.id}`} aria-label={label} aria-pressed={openId === post.id}
              onClick={() => setOpenId(openId === post.id ? null : post.id)}
              style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: "10px 4px", cursor: "pointer",
                background: openId === post.id ? "rgba(255,255,255,0.25)" : "transparent", border: 0, borderRadius: 8, color: "#f2e8d8", fontFamily: "inherit" }}>
              <span aria-hidden="true" style={{ fontSize: stage === "Seed" ? 22 : 40, lineHeight: 1 }}>{glyphOf(species, stage)}</span>
              <span style={{ fontSize: 11 }}>@{post.username}</span>
            </button>
          );
        })}
      </div>
      {open && (
        <section data-testid="plant-tag" aria-label={`${speciesOf(open.id).name} planted by @${open.username}`}
          style={{ marginTop: 16, padding: 16, background: "#fbfaf2", border: "2px solid #9db58a", borderRadius: 10 }}>
          <div style={{ fontSize: 12, color: THEME.muted, marginBottom: 6 }}>
            {speciesOf(open.id).name} · {stageOf(open, now)} · planted by <Link href={`/profile/${open.username}`} style={{ color: "#2f5a2a" }}>@{open.username}</Link>
          </div>
          <SafePost post={open} index={openIndex} interactions={interactions} coverBackground="#eef3e4">
            <p style={{ margin: "0 0 8px", lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{open.text}</p>
          </SafePost>
        </section>
      )}
    </ModeShell>
  );
}
