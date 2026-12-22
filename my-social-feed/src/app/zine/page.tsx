"use client";
import React, { useState } from "react";
import Link from "next/link";
import ModeShell, { type ModeTheme } from "@/components/feedMode/ModeShell";
import SafePost from "@/components/feedMode/SafePost";
import { useFeed, type FeedTab } from "@/hooks/useFeed";
import { usePostInteractions } from "@/hooks/usePostInteractions";
import { PAGE_SIZE } from "@/lib/constants";
import { GALLERY_CELL_SIZES, srcSetFor } from "@/lib/imageVariants";
import { useBrowserValue } from "@/hooks/useBrowserValue";
import { clipping, issueNumber, ransomNote } from "./clippings";

const THEME: ModeTheme = {
  background: "#d9d6cf", text: "#111", muted: "#444", border: "#111",
  activeBackground: "#111", activeText: "#fff", font: '"Courier New", monospace',
};

function Title() {
  return (
    <span aria-label="RADZINE" style={{ display: "inline-flex", gap: 2, flexWrap: "wrap" }}>
      {ransomNote("RADZINE").map((l, i) => (
        <span key={i} aria-hidden="true" style={{ fontFamily: l.font, fontSize: l.size, padding: "0 3px", background: l.inverted ? "#111" : "#fff", color: l.inverted ? "#fff" : "#111", border: "1px solid #111" }}>
          {l.char}
        </span>
      ))}
    </span>
  );
}

/** The feed as a photocopied, cut-and-paste zine (product roadmap Phase 5). */
export default function ZinePage() {
  const [tab, setTab] = useState<FeedTab>("algo");
  const feed = useFeed(tab, PAGE_SIZE);
  const interactions = usePostInteractions(feed.setPosts);
  // Counted from the reader's own date, in the browser only (see useBrowserValue).
  const issue = useBrowserValue(() => issueNumber(new Date()));

  return (
    <ModeShell
      title={<Title />}
      subtitle={<div style={{ fontSize: 12, marginTop: 6 }}>{issue === null ? "\u00a0" : `issue #${issue} · free · copy it, pass it on`}</div>}
      theme={THEME}
      tab={tab}
      onTabChange={setTab}
      feed={feed}
      settingsPath="/settings/algo"
      loadingText="warming up the photocopier…"
      emptyText="nothing to paste in yet."
    >
      <div data-testid="zine-pages" style={{ columnWidth: 240, columnGap: 24 }}>
        {feed.posts.map((post, i) => {
          const cut = clipping(post);
          const picture = post.image_urls?.[0] || post.image_url;
          const ink = cut.inverted ? "#fff" : "#111";
          return (
            <article key={post.id} data-post-surface={cut.inverted ? "dark" : "paper"} data-testid={`clipping-${post.id}`} style={{
              breakInside: "avoid", position: "relative", margin: "18px 4px 26px", padding: "14px 14px 8px",
              background: cut.inverted ? "#111" : "#fdfdfb", color: ink, fontFamily: cut.font,
              transform: `rotate(${cut.tilt}deg)`, boxShadow: "2px 3px 0 rgba(0,0,0,0.25)",
            }}>
              {cut.taped && <span aria-hidden="true" style={{ position: "absolute", top: -9, left: "35%", width: 64, height: 18, background: "rgba(240,230,170,0.75)", transform: "rotate(-4deg)" }} />}
              <SafePost post={post} index={i} interactions={interactions} coverBackground={cut.inverted ? "#282828" : "#e9e6dd"}>
                {picture && (
                  <img src={picture} srcSet={srcSetFor(post.image_variants, picture)} sizes={GALLERY_CELL_SIZES} alt=""
                    style={{ width: "100%", filter: "grayscale(1) contrast(1.6)", marginBottom: 8 }} />
                )}
                <p className="keep-case" style={{ margin: "0 0 6px", lineHeight: 1.45, whiteSpace: "pre-wrap" }}>{post.text}</p>
                <div style={{ fontSize: 11, textAlign: "right" }}>
                  — <Link className="keep-case" href={`/profile/${post.username}`} style={{ color: ink }}>@{post.username}</Link>
                </div>
              </SafePost>
            </article>
          );
        })}
      </div>
    </ModeShell>
  );
}
