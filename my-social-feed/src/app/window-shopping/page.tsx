"use client";

import React, { useState } from "react";
import Link from "next/link";
import ModeShell, { type ModeTheme } from "@/components/feedMode/ModeShell";
import SafePost from "@/components/feedMode/SafePost";
import { useFeed, type FeedTab } from "@/hooks/useFeed";
import { usePostInteractions } from "@/hooks/usePostInteractions";
import { PAGE_SIZE } from "@/lib/constants";
import { proxyIfNeeded } from "@/lib/utils";
import { GALLERY_CELL_SIZES, srcSetFor } from "@/lib/imageVariants";
import { storefront } from "./storefronts";
import "./window-shopping.css";

const THEME: ModeTheme = {
  background: "#f1eee5",
  text: "#302f29",
  muted: "#56584f",
  border: "#a9a292",
  activeBackground: "#214f44",
  activeText: "#ffffff",
  font: "Georgia, serif",
};

export default function WindowShoppingPage() {
  const [tab, setTab] = useState<FeedTab>("algo");
  const feed = useFeed(tab, PAGE_SIZE);
  const interactions = usePostInteractions(feed.setPosts);

  return (
    <div className="shopping-mode">
      <ModeShell
        title="Window Shopping"
        theme={THEME}
        tab={tab}
        onTabChange={setTab}
        feed={feed}
        settingsPath="/settings/algo"
        loadingText="Opening the shutters…"
        emptyText="Every shop is closed today."
        maxWidth={1420}
        subtitle={
          <div className="shopping-subtitle">
            Stroll the street. Every window holds a post.
          </div>
        }
      >
        <div data-testid="shop-street" className="shopping-street">
          {feed.posts.map((post, index) => {
            const shop = storefront(post);
            const picture = post.image_urls?.[0] || post.image_url;
            const media = !!(picture || post.video_url || post.audio_url);

            return (
              <article
                key={post.id}
                data-testid={`storefront-${post.id}`}
                aria-label={shop.shopName}
                className="shopping-shop"
                data-facade={index % 4}
                style={{
                  "--awning": shop.awning.stripe,
                  "--canvas": shop.awning.base,
                } as React.CSSProperties}
              >
                <div className="shopping-cornice" aria-hidden="true" />

                <div className="shopping-sign">
                  <span className="shopping-number" aria-hidden="true">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <h2>{shop.shopName}</h2>
                </div>

                <div className="shopping-awning" aria-hidden="true">
                  <div />
                </div>

                <div className="shopping-front">
                  <div className="shopping-window" data-post-surface="paper">
                    <SafePost
                      post={post}
                      index={index}
                      interactions={interactions}
                      coverBackground="#e2ece7"
                      variant="compact"
                    >
                      {post.video_url ? (
                        <video
                          className="shopping-media"
                          src={post.video_url}
                          poster={picture ? proxyIfNeeded(picture) : undefined}
                          controls
                          playsInline
                          preload="metadata"
                        />
                      ) : picture ? (
                        /* eslint-disable-next-line @next/next/no-img-element */
                        <img
                          className="shopping-media"
                          src={proxyIfNeeded(picture)}
                          srcSet={srcSetFor(post.image_variants, picture, proxyIfNeeded)}
                          sizes={GALLERY_CELL_SIZES}
                          alt=""
                          loading="lazy"
                        />
                      ) : null}

                      {post.audio_url && (
                        <audio
                          className="shopping-audio"
                          src={post.audio_url}
                          controls
                          preload="metadata"
                        />
                      )}

                      {post.text && (
                        <p
                          className="shopping-words keep-case"
                          data-caption={media}
                        >
                          {post.text}
                        </p>
                      )}

                      <div className="shopping-owner">
                        <span>Kept by</span>
                        <Link className="keep-case" href={`/profile/${post.username}`}>@{post.username}</Link>
                      </div>
                    </SafePost>
                  </div>

                  <div className="shopping-sill" aria-hidden="true" />

                  <Link className="shopping-enter" href={`/post/${post.id}`}>
                    <span>Step inside</span>
                    <svg
                      aria-hidden="true"
                      width="21"
                      height="21"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M4 12h15m-6-6 6 6-6 6" />
                    </svg>
                  </Link>
                </div>

                <div className="shopping-pavement" aria-hidden="true" />
              </article>
            );
          })}
        </div>
      </ModeShell>
    </div>
  );
}
