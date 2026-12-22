"use client";
import React, { useMemo, useState } from "react";
import Link from "next/link";
import ModeShell, { type ModeTheme } from "@/components/feedMode/ModeShell";
import SafePost, { type Interactions } from "@/components/feedMode/SafePost";
import { useFeed, type FeedTab } from "@/hooks/useFeed";
import { usePostInteractions } from "@/hooks/usePostInteractions";
import { PAGE_SIZE } from "@/lib/constants";
import type { Post } from "@/types/post";
import SignPicker from "./SignPicker";
import { SIGNS, bySign, glyphOf } from "./signs";
import { useMySign } from "./useMySign";

const THEME: ModeTheme = {
  background: "#0b1026", text: "#e8ecff", muted: "#9aa3cf", border: "#2a3366",
  activeBackground: "#e8ecff", activeText: "#0b1026", font: "Georgia, serif",
};
const PANEL: React.CSSProperties = { background: "#131a3a", border: "1px solid #2a3366", borderRadius: 14, padding: 16 };

function Reading({ post, index, interactions }: { post: Post | undefined; index: number; interactions: Interactions }) {
  if (!post) return <p style={{ color: THEME.muted, fontStyle: "italic", margin: 0 }}>The stars are quiet today.</p>;
  return (
    <SafePost post={post} index={index} interactions={interactions} variant={index === 0 ? "standard" : "compact"} coverBackground="#1d2550">
      <p className="keep-case" style={{ margin: "0 0 6px", lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{post.text}</p>
      <div className="rs-post-byline" style={{ fontSize: 12 }}>
        as told by <Link className="keep-case" href={`/profile/${post.username}`} style={{ color: "inherit" }}>@{post.username}</Link>
      </div>
    </SafePost>
  );
}

/** The feed as today's horoscope, one reading per sign (product roadmap Phase 5). */
export default function AstrologyPage() {
  const [tab, setTab] = useState<FeedTab>("algo");
  const feed = useFeed(tab, PAGE_SIZE * 2);
  const interactions = usePostInteractions(feed.setPosts);
  const groups = useMemo(() => bySign(feed.posts), [feed.posts]);
  const { mine, choose, saveError, signedIn } = useMySign();

  const others = SIGNS.filter((s) => s.name !== mine?.sign);
  return (
    <ModeShell title="Astrology" theme={THEME} tab={tab} onTabChange={setTab} feed={feed} settingsPath="/settings/algo"
      loadingText="Reading the stars…" emptyText="No stars out tonight."
      subtitle={<div style={{ fontSize: 13, color: THEME.muted, marginTop: 6 }}>Posters who haven&apos;t chosen a sign are given one at random. For fun, not fate.</div>}>
      {mine && <SignPicker mine={mine} signedIn={signedIn} saveError={saveError} onChoose={(sign) => void choose(sign)} muted={THEME.muted} />}
      {mine && (
        <section data-post-surface="dark" data-testid="my-reading" aria-label={`Your reading, ${mine.sign}`} style={{ ...PANEL, marginBottom: 24, borderColor: "#e8ecff" }}>
          <h2 style={{ margin: "0 0 10px", fontSize: 24 }}>{glyphOf(mine.sign)} {mine.sign}: your reading</h2>
          <Reading post={groups.get(mine.sign)![0]} index={0} interactions={interactions} />
        </section>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 16 }}>
        {others.map((s, i) => (
          <section key={s.name} data-post-surface="dark" data-testid={`sign-${s.name}`} aria-label={s.name} style={PANEL}>
            <h2 style={{ margin: "0 0 8px", fontSize: 18 }}>{s.glyph} {s.name}</h2>
            <Reading post={groups.get(s.name)![0]} index={i + 1} interactions={interactions} />
          </section>
        ))}
      </div>
    </ModeShell>
  );
}
