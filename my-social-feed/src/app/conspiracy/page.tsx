"use client";
import React, { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import ModeShell, { type ModeTheme } from "@/components/feedMode/ModeShell";
import SafePost from "@/components/feedMode/SafePost";
import { useFeed, type FeedTab } from "@/hooks/useFeed";
import { usePostInteractions } from "@/hooks/usePostInteractions";
import { MAX_PINS, describeThread, pinStyle, threadsBetween } from "./board";

const THEME: ModeTheme = {
  background: "#2b1d12", text: "#f3e9d8", muted: "#c9b79a", border: "#6b4f35",
  activeBackground: "#f3e9d8", activeText: "#2b1d12", font: "'Courier New', monospace",
};
const STRING = "#d22b2b";
type Point = { x: number; y: number };

/** The feed pinned to a corkboard, strung together by what posts share (product roadmap Phase 5). */
export default function ConspiracyPage() {
  const [tab, setTab] = useState<FeedTab>("algo");
  const feed = useFeed(tab, MAX_PINS);
  const interactions = usePostInteractions(feed.setPosts);
  const pinned = useMemo(() => feed.posts.slice(0, MAX_PINS), [feed.posts]);
  const threads = useMemo(() => threadsBetween(pinned), [pinned]);
  const boardRef = useRef<HTMLDivElement>(null);
  const [pins, setPins] = useState<Record<number, Point>>({});
  const [size, setSize] = useState({ width: 0, height: 0 });

  // Strings run between where the notes' pins actually landed in the layout.
  const measure = useCallback(() => {
    const board = boardRef.current;
    if (!board) return;
    const origin = board.getBoundingClientRect();
    const next: Record<number, Point> = {};
    board.querySelectorAll<HTMLElement>("[data-pin]").forEach((el) => {
      const r = el.getBoundingClientRect();
      next[Number(el.dataset.pin)] = { x: r.left - origin.left + r.width / 2, y: r.top - origin.top + r.height / 2 };
    });
    setPins(next);
    setSize({ width: origin.width, height: origin.height });
  }, []);

  useLayoutEffect(() => {
    measure();
    if (typeof ResizeObserver === "undefined" || !boardRef.current) return;
    const observer = new ResizeObserver(measure);
    observer.observe(boardRef.current);
    return () => observer.disconnect();
  }, [measure, pinned]);

  const posterOf = (id: number) => pinned.find((p) => p.id === id)?.username ?? "";

  return (
    <ModeShell title="Conspiracy Board" theme={THEME} tab={tab} onTabChange={setTab} feed={feed} settingsPath="/settings/algo"
      loadingText="Pinning it all up…" emptyText="Nothing to connect. Yet." maxWidth={1100} hideLoadMore
      subtitle={<div style={{ fontSize: 13, color: THEME.muted, marginTop: 6 }}>Red string joins posts that share a hashtag, a mention or a poster. It&apos;s all connected.</div>}>
      <div ref={boardRef} data-testid="cork-board" style={{
        position: "relative", padding: 18, borderRadius: 8, border: "12px solid #6b4f35",
        background: "radial-gradient(circle at 20% 30%, #c9955f 0 2px, transparent 3px) 0 0 / 22px 22px, #b8834f",
        display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 26,
      }}>
        <svg aria-hidden="true" width={size.width} height={size.height} style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 2 }}>
          {threads.map((t) => {
            const a = pins[t.from];
            const b = pins[t.to];
            return a && b ? <line key={`${t.from}-${t.to}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={STRING} strokeWidth={2} opacity={0.85} /> : null;
          })}
        </svg>
        {pinned.map((post, i) => {
          const look = pinStyle(post.id);
          return (
            <article key={post.id} data-testid={`note-${post.id}`} style={{
              position: "relative", background: "#fdf8e6", color: "#2b2418", padding: "22px 12px 10px",
              transform: `rotate(${look.tilt}deg)`, boxShadow: "2px 3px 6px rgba(0,0,0,0.35)", zIndex: 1,
            }}>
              <span data-pin={post.id} aria-hidden="true" style={{ position: "absolute", top: 6, left: "50%", width: 12, height: 12, marginLeft: -6, borderRadius: "50%", background: look.pin, boxShadow: "0 1px 2px rgba(0,0,0,0.5)", zIndex: 3 }} />
              <SafePost post={post} index={i} interactions={interactions} coverBackground="#f1e8c8">
                <p style={{ margin: "0 0 6px", fontSize: 13, lineHeight: 1.45, whiteSpace: "pre-wrap" }}>{post.text}</p>
                <div style={{ fontSize: 11 }}>
                  <Link href={`/profile/${post.username}`} style={{ color: "#7a2a1a" }}>@{post.username}</Link>
                </div>
              </SafePost>
            </article>
          );
        })}
      </div>
      <section aria-label="Connections" style={{ marginTop: 18, fontSize: 13, color: THEME.muted }}>
        <h2 style={{ fontSize: 15, margin: "0 0 6px", color: THEME.text }}>The connections ({threads.length})</h2>
        {threads.length === 0 ? <p style={{ margin: 0 }}>No string yet: nothing pinned here shares a tag, a mention or a poster.</p> : (
          <ul data-testid="connections" style={{ margin: 0, paddingLeft: 18 }}>
            {threads.map((t) => <li key={`${t.from}-${t.to}`}>{describeThread(t, posterOf)}</li>)}
          </ul>
        )}
      </section>
    </ModeShell>
  );
}
