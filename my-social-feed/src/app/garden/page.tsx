"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import ModeShell, { type ModeTheme } from "@/components/feedMode/ModeShell";
import SafePost from "@/components/feedMode/SafePost";
import { useFeed, type FeedTab } from "@/hooks/useFeed";
import { usePostInteractions } from "@/hooks/usePostInteractions";
import { PAGE_SIZE } from "@/lib/constants";
import { proxyIfNeeded } from "@/lib/utils";
import { GALLERY_CELL_SIZES, srcSetFor } from "@/lib/imageVariants";
import { speciesOf, stageOf } from "./plants";
import PlantIllustration from "./PlantIllustration";
import "./garden.css";

const THEME: ModeTheme = {
  background: "#edf2e6",
  text: "#213c2d",
  muted: "#455d4c",
  border: "#8ca18a",
  activeBackground: "#215b43",
  activeText: "#ffffff",
  font: "Georgia, serif",
};

const BED_SIZE = 6;

export default function GardenPage() {
  const [tab, setTab] = useState<FeedTab>("algo");
  const feed = useFeed(tab, PAGE_SIZE);
  const interactions = usePostInteractions(feed.setPosts);
  const now = useMemo(() => Math.floor(Date.now() / 1000), []);
  const [openId, setOpenId] = useState<number | null>(null);
  const reader = useRef<HTMLElement>(null);
  const lastPlant = useRef<HTMLButtonElement | null>(null);

  const openIndex = openId === null
    ? 0
    : Math.max(0, feed.posts.findIndex((post) => post.id === openId));
  const open = feed.posts[openIndex];
  const picture = open?.image_urls?.[0] || open?.image_url;

  const beds = Array.from(
    { length: Math.ceil(feed.posts.length / BED_SIZE) },
    (_, index) => feed.posts.slice(index * BED_SIZE, (index + 1) * BED_SIZE),
  );

  function selectPlant(id: number, button: HTMLButtonElement) {
    lastPlant.current = button;
    setOpenId(id);

    requestAnimationFrame(() => {
      const panel = reader.current;
      if (!panel) return;

      panel.focus({ preventScroll: true });
      const bounds = panel.getBoundingClientRect();

      if (
        window.matchMedia?.("(max-width: 899px)")?.matches ||
        bounds.top < 0 ||
        bounds.top > window.innerHeight - 180
      ) {
        panel.scrollIntoView?.({ block: "start", behavior: "instant" });
      }
    });
  }

  function returnToPlant() {
    const button = lastPlant.current?.isConnected
      ? lastPlant.current
      : document.querySelector<HTMLButtonElement>(
        '.garden-plot [aria-pressed="true"]',
      );

    button?.focus({ preventScroll: true });
    button?.scrollIntoView?.({ block: "center", behavior: "instant" });
  }

  return (
    <div className="garden-mode">
      <ModeShell
        title="Garden"
        theme={THEME}
        tab={tab}
        onTabChange={(next) => {
          setTab(next);
          setOpenId(null);
          lastPlant.current = null;
        }}
        feed={feed}
        settingsPath="/settings/algo"
        loadingText="Turning the soil…"
        emptyText="Nothing planted yet."
        maxWidth={1340}
        subtitle={
          <div className="garden-subtitle">
            <strong>Select a plant to read its post</strong>
            <span>Likes, reposts, saves and replies help it grow.</span>
          </div>
        }
      >
        <div className="garden-layout">
          <div data-testid="garden-bed" className="garden-grounds">
            {beds.map((bed, index) => (
              <div
                className="garden-plot"
                role="group"
                aria-label={`Garden bed ${index + 1}`}
                key={bed[0].id}
              >
                {bed.map((post) => {
                  const species = speciesOf(post.id);
                  const stage = stageOf(post, now);
                  const label = `${species.name}, ${stage.toLowerCase()}, planted by @${post.username}`;
                  const selected = open?.id === post.id;

                  return (
                    <button
                      key={post.id}
                      type="button"
                      data-testid={`plant-${post.id}`}
                      aria-label={label}
                      aria-pressed={selected}
                      aria-controls="garden-reader"
                      title={label}
                      className="garden-plant"
                      data-stage={stage}
                      onClick={(event) => selectPlant(post.id, event.currentTarget)}
                    >
                      <PlantIllustration species={species} stage={stage} seed={post.id} />
                      <span className="garden-marker">
                        <span className="keep-case">@{post.username}</span>
                      </span>
                      {selected && (
                        <span className="garden-check" aria-hidden="true">✓</span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>

          {open && (
            <section
              ref={reader}
              id="garden-reader"
              className="garden-reader"
              data-post-surface="paper"
              data-testid="plant-tag"
              aria-label={`${speciesOf(open.id).name} planted by @${open.username}`}
              tabIndex={-1}
            >
              <div className="garden-reader-heading">
                <div className="garden-reader-specimen">
                  <PlantIllustration
                    species={speciesOf(open.id)}
                    stage={stageOf(open, now)}
                    seed={open.id}
                  />
                </div>
                <div>
                  <h2>{speciesOf(open.id).name}</h2>
                  <span className="garden-stage">{stageOf(open, now)}</span>
                </div>
              </div>

              <div className="rs-post-byline garden-byline">
                Planted by{" "}
                <Link className="keep-case" href={`/profile/${open.username}`}>@{open.username}</Link>
              </div>

              <SafePost
                key={open.id}
                post={open}
                index={openIndex}
                interactions={interactions}
                coverBackground="#e3eddf"
                variant="standard"
              >
                {open.video_url ? (
                  <video
                    key={open.video_url}
                    className="garden-media"
                    src={open.video_url}
                    poster={picture ? proxyIfNeeded(picture) : undefined}
                    controls
                    playsInline
                    preload="metadata"
                  />
                ) : picture ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    className="garden-media"
                    src={proxyIfNeeded(picture)}
                    srcSet={srcSetFor(open.image_variants, picture, proxyIfNeeded)}
                    sizes={GALLERY_CELL_SIZES}
                    alt=""
                    loading="lazy"
                  />
                ) : null}

                {open.audio_url && (
                  <audio
                    className="garden-audio"
                    src={open.audio_url}
                    controls
                    preload="metadata"
                  />
                )}

                {open.text && <p className="garden-words keep-case">{open.text}</p>}
              </SafePost>

              <div className="garden-reader-footer">
                <button type="button" onClick={returnToPlant}>
                  Back to plant
                </button>
                <Link href={`/post/${open.id}`}>Open post</Link>
              </div>
            </section>
          )}
        </div>
      </ModeShell>
    </div>
  );
}
