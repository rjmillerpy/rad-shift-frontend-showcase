"use client";
import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import ModeShell, { type ModeTheme } from "@/components/feedMode/ModeShell";
import SafePost, { type Interactions } from "@/components/feedMode/SafePost";
import { useFeed, type FeedTab } from "@/hooks/useFeed";
import { usePostInteractions } from "@/hooks/usePostInteractions";
import { PAGE_SIZE } from "@/lib/constants";
import type { Post } from "@/types/post";
import { SIGN_KEY, SIGNS, bySign, isSign, type SignName } from "./signs";

const THEME: ModeTheme = {
  background: "#0b1026", text: "#e8ecff", muted: "#9aa3cf", border: "#2a3366",
  activeBackground: "#e8ecff", activeText: "#0b1026", font: "Georgia, serif",
};
const PANEL: React.CSSProperties = { background: "#131a3a", border: "1px solid #2a3366", borderRadius: 14, padding: 16 };

function Reading({ post, index, interactions }: { post: Post | undefined; index: number; interactions: Interactions }) {
  if (!post) return <p style={{ color: THEME.muted, fontStyle: "italic", margin: 0 }}>The stars are quiet today.</p>;
  return (
    <SafePost post={post} index={index} interactions={interactions} coverBackground="#1d2550">
      <p style={{ margin: "0 0 6px", lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{post.text}</p>
      <div style={{ fontSize: 12, color: THEME.muted }}>
        as told by <Link href={`/profile/${post.username}`} style={{ color: THEME.muted }}>@{post.username}</Link>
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
  const [mine, setMine] = useState<SignName | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(SIGN_KEY);
      if (isSign(saved)) setMine(saved);
    } catch { /* storage blocked: the reader just picks again */ }
  }, []);

  const choose = (value: string) => {
    const sign = isSign(value) ? value : null;
    setMine(sign);
    try {
      if (sign) localStorage.setItem(SIGN_KEY, sign);
      else localStorage.removeItem(SIGN_KEY);
    } catch { /* not remembered; still shown */ }
  };

  const others = SIGNS.filter((s) => s.name !== mine);
  return (
    <ModeShell title="Astrology" theme={THEME} tab={tab} onTabChange={setTab} feed={feed} settingsPath="/settings/algo"
      loadingText="Reading the stars…" emptyText="No stars out tonight."
      subtitle={<div style={{ fontSize: 13, color: THEME.muted, marginTop: 6 }}>Posters are given signs at random. For fun, not fate.</div>}>
      <label style={{ display: "block", marginBottom: 16, fontSize: 14 }}>
        Your sign{" "}
        <select value={mine ?? ""} onChange={(e) => choose(e.target.value)} style={{ marginLeft: 8, padding: "4px 8px", fontFamily: "inherit" }}>
          <option value="">Choose…</option>
          {SIGNS.map((s) => <option key={s.name} value={s.name}>{s.glyph} {s.name}</option>)}
        </select>
      </label>
      {mine && (
        <section data-testid="my-reading" aria-label={`Your reading, ${mine}`} style={{ ...PANEL, marginBottom: 24, borderColor: "#e8ecff" }}>
          <h2 style={{ margin: "0 0 10px", fontSize: 24 }}>{SIGNS.find((s) => s.name === mine)!.glyph} {mine} — your reading</h2>
          <Reading post={groups.get(mine)![0]} index={0} interactions={interactions} />
        </section>
      )}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 16 }}>
        {others.map((s, i) => (
          <section key={s.name} data-testid={`sign-${s.name}`} aria-label={s.name} style={PANEL}>
            <h2 style={{ margin: "0 0 8px", fontSize: 18 }}>{s.glyph} {s.name}</h2>
            <Reading post={groups.get(s.name)![0]} index={i + 1} interactions={interactions} />
          </section>
        ))}
      </div>
    </ModeShell>
  );
}
