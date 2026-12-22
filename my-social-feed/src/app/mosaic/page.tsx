"use client";

import { useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import Image from "next/image";
import ModeShell, { type ModeTheme } from "@/components/feedMode/ModeShell";
import { AiTag, WarningLabel } from "@/components/feedMode/BriefText";
import { isAiLabelled } from "@/components/feedMode/postSafety";
import { MOSAIC_PAGE_SIZE } from "@/lib/constants";
import { useFeed, type FeedTab } from "@/hooks/useFeed";
import { usePostInteractions } from "@/hooks/usePostInteractions";
import PostActions from "@/components/PostActions";
import { postActionState } from "@/components/postActionState";
import styles from "./mosaic.module.css";

const THEME: ModeTheme = {
  background: "#101412",
  text: "#f5f8f5",
  muted: "#c3cec7",
  border: "#56635b",
  activeBackground: "#f5f8f5",
  activeText: "#101412",
};

const PALETTE = [
  "#78b8dc", "#80c89c", "#6dbfb4", "#a54169",
  "#dfaa70", "#86529e", "#b0ce80", "#534b9e",
  "#dad17f", "#aa553f", "#477baa", "#8ebdb1",
  "#69438c", "#d89aa6", "#678b60", "#426979",
] as const;

function linear(channel: number): number {
  const n = channel / 255;
  return n <= 0.04045 ? n / 12.92 : ((n + 0.055) / 1.055) ** 2.4;
}

function tilePaint(id: number) {
  const color = PALETTE[Math.abs(id * 137) % PALETTE.length];
  const value = Number.parseInt(color.slice(1), 16);
  const luminance =
    0.2126 * linear((value >> 16) & 255) +
    0.7152 * linear((value >> 8) & 255) +
    0.0722 * linear(value & 255);

  // Choose the higher-contrast foreground. The reading wash increases
  // contrast further in the same direction.
  const darkInk = (luminance + 0.05) / 0.05 >= 1.05 / (luminance + 0.05);

  return {
    color,
    ink: darkInk ? "#090e0b" : "#ffffff",
    wash: darkInk ? "rgba(255,255,255,.19)" : "rgba(0,0,0,.22)",
  };
}

function position(index: number, columns: number) {
  const pair = columns * 2 - 1;
  const within = index % pair;
  const odd = within >= columns;
  return {
    row: Math.floor(index / pair) * 2 + Number(odd),
    column: odd ? within - columns + 0.5 : within,
  };
}

export default function MosaicPage() {
  const [tab, setTab] = useState<FeedTab>("algo");
  const feed = useFeed(tab, MOSAIC_PAGE_SIZE);
  const interactions = usePostInteractions(feed.setPosts);
  const grid = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hovered, setHovered] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const hasPosts = feed.posts.length > 0;

  useLayoutEffect(() => {
    const element = grid.current;
    if (!element) return;

    const measure = () => setWidth(element.clientWidth);
    measure();

    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }

    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasPosts]);

  const columns = Math.max(2, Math.min(5, Math.floor(width / 190)));
  const tileWidth = width / columns;
  const tileHeight = Math.max(230, tileWidth * 1.16);
  const step = tileHeight * 0.75;
  const lastRow = hasPosts ? position(feed.posts.length - 1, columns).row : 0;

  return (
    <ModeShell
      title="mosaic"
      subtitle={
        <p className={styles.instruction}>
          open a tile to read the post. use ••• for actions.
        </p>
      }
      theme={THEME}
      tab={tab}
      onTabChange={(next) => {
        setTab(next);
        setSelected(null);
        setHovered(null);
      }}
      feed={feed}
      settingsPath="/settings/mosaic"
      loadingText="loading mosaic..."
    >
      <div
        ref={grid}
        data-testid="mosaic-grid"
        className={styles.grid}
        style={{ height: width ? lastRow * step + tileHeight : 230 }}
      >
        {width > 0 && feed.posts.map((post, index) => {
          const location = position(index, columns);
          const x = location.column * tileWidth;
          const y = location.row * step;
          const paint = tilePaint(post.id);
          const covered = Boolean(post.content_warning);
          const picture = covered ? null : post.image_urls?.[0] || post.image_url;
          const active = hovered === post.id;
          const ai = isAiLabelled(post);
          const automated = Boolean(post.automated);
          const mediaLabel = covered ? "" : post.video_url
            ? "▶ Video"
            : post.audio_url
              ? "♫ audio"
              : (post.image_urls?.length ?? 0) > 1
                ? `${post.image_urls?.length} photos`
                : "";

          const tileStyle = {
            left: x,
            top: y,
            width: tileWidth,
            height: tileHeight,
            "--tile-color": paint.color,
            "--tile-ink": paint.ink,
            "--tile-wash": paint.wash,
          } as CSSProperties;

          return (
            <div
              key={post.id}
              className={styles.tile}
              style={tileStyle}
              data-selected={selected === post.id}
              onMouseLeave={() => setHovered(null)}
            >
              <Link
                className={styles.link}
                data-testid={`tile-${post.id}`}
                data-hex-x={x}
                data-hex-y={y}
                href={`/post/${post.id}`}
                aria-label={`open post by ${post.username}`}
                aria-describedby={`mosaic-description-${post.id}`}
                onMouseEnter={() => setHovered(post.id)}
                onFocus={() => setSelected(post.id)}
                onPointerDown={() => setSelected(post.id)}
              >
                <span className={styles.face}>
                  {picture && (
                    <span className={styles.photo}>
                      <Image
                        src={picture}
                        alt=""
                        fill
                        unoptimized
                        sizes="240px"
                        style={{ objectFit: "cover" }}
                      />
                    </span>
                  )}

                  <span
                    id={`mosaic-description-${post.id}`}
                    className={styles.reading}
                    data-photo={Boolean(picture)}
                    data-testid={active && !covered ? `hover-${post.id}` : undefined}
                  >
                    {(ai || automated) && (
                      <span className={styles.labels}>
                        {ai && <AiTag />}
                        {automated && <span>automated</span>}
                      </span>
                    )}

                    {post.content_warning ? (
                      <span
                        className={styles.words}
                        data-testid={`warning-${post.id}`}
                      >
                        ⚠ <WarningLabel warning={post.content_warning} />
                      </span>
                    ) : (
                      <>
                        {mediaLabel && <span className={styles.media}>{mediaLabel}</span>}
                        {(!picture || active) && post.text && (
                          <span className={`${styles.words} keep-case`}>{post.text}</span>
                        )}
                      </>
                    )}

                    <span className={`${styles.author} keep-case`}>@{post.username}</span>
                  </span>
                </span>
              </Link>

              <div
                className={`rs-mosaic-actions ${styles.actions}`}
                data-post-surface="dark"
                onFocus={() => setSelected(post.id)}
              >
                <PostActions
                  {...postActionState(post)}
                  {...interactions}
                  index={index}
                  variant="compact"
                  tile
                  metadataExpanded={false}
                  onToggleMetadata={() => undefined}
                />
              </div>
            </div>
          );
        })}
      </div>
    </ModeShell>
  );
}
