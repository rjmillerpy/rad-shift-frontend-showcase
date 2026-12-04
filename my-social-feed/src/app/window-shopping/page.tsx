"use client";
import React, { useState } from "react";
import Link from "next/link";
import ModeShell, { type ModeTheme } from "@/components/feedMode/ModeShell";
import SafePost from "@/components/feedMode/SafePost";
import { useFeed, type FeedTab } from "@/hooks/useFeed";
import { usePostInteractions } from "@/hooks/usePostInteractions";
import { PAGE_SIZE } from "@/lib/constants";
import { GALLERY_CELL_SIZES, srcSetFor } from "@/lib/imageVariants";
import { storefront } from "./storefronts";

const THEME: ModeTheme = {
  background: "#e9e4d8", text: "#2b2924", muted: "#6b665a", border: "#b9b2a0",
  activeBackground: "#2b2924", activeText: "#f4efe4", font: "Georgia, serif",
};

/** The feed as a street of shop windows (product roadmap Phase 5). */
export default function WindowShoppingPage() {
  const [tab, setTab] = useState<FeedTab>("algo");
  const feed = useFeed(tab, PAGE_SIZE);
  const interactions = usePostInteractions(feed.setPosts);

  return (
    <ModeShell title="Window Shopping" theme={THEME} tab={tab} onTabChange={setTab} feed={feed} settingsPath="/settings/algo"
      loadingText="Opening the shutters…" emptyText="Every shop is closed today."
      subtitle={<div style={{ fontSize: 13, color: THEME.muted, marginTop: 6 }}>Stroll the street. Every window holds a post.</div>}>
      <div data-testid="shop-street" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(250px, 1fr))", gap: 22, paddingBottom: 18, borderBottom: "10px solid #8d8778" }}>
        {feed.posts.map((post, i) => {
          const shop = storefront(post);
          const picture = post.image_urls?.[0] || post.image_url;
          return (
            <article key={post.id} data-testid={`storefront-${post.id}`} aria-label={shop.shopName} style={{ background: "#7a5a43", borderRadius: "6px 6px 0 0", overflow: "hidden", display: "flex", flexDirection: "column" }}>
              <div aria-hidden="true" style={{ height: 26, background: `repeating-linear-gradient(90deg, ${shop.awning.stripe} 0 18px, ${shop.awning.base} 18px 36px)`, borderBottom: "4px solid rgba(0,0,0,0.2)" }} />
              <h2 style={{ margin: 0, padding: "8px 10px", background: "#2b2924", color: "#f4e4b8", fontSize: 17, textAlign: "center", letterSpacing: 1 }}>{shop.shopName}</h2>
              <div style={{ margin: 10, padding: 12, background: "linear-gradient(135deg, #dfeef0 0%, #f7fbfb 45%, #dfeef0 100%)", border: "6px solid #5c4331", borderRadius: 4, flex: 1, color: "#1f2a2c" }}>
                <SafePost post={post} index={i} interactions={interactions} coverBackground="#cfe2e4">
                  {picture && <img src={picture} srcSet={srcSetFor(post.image_variants, picture)} sizes={GALLERY_CELL_SIZES} alt="" style={{ width: "100%", maxHeight: 160, objectFit: "cover", borderRadius: 3, marginBottom: 8 }} />}
                  <p style={{ margin: "0 0 8px", lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{post.text}</p>
                  <div style={{ fontSize: 12, color: "#4f5c5e" }}>
                    {shop.trade} · kept by <Link href={`/profile/${post.username}`} style={{ color: "#2c4a7a" }}>@{post.username}</Link>
                  </div>
                </SafePost>
              </div>
            </article>
          );
        })}
      </div>
    </ModeShell>
  );
}
