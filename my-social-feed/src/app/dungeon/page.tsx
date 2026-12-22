"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import ModeShell, { type ModeTheme } from "@/components/feedMode/ModeShell";
import SafePost from "@/components/feedMode/SafePost";
import { useFeed, type FeedTab } from "@/hooks/useFeed";
import { usePostInteractions } from "@/hooks/usePostInteractions";
import { PAGE_SIZE } from "@/lib/constants";
import { proxyIfNeeded } from "@/lib/utils";
import { GALLERY_CELL_SIZES, srcSetFor } from "@/lib/imageVariants";
import {
  REST_EVERY,
  back,
  deeper,
  lurker,
  needsDigging,
  roomName,
  stepAt,
  stepCount,
} from "./rooms";
import "./dungeon.css";

const THEME: ModeTheme = {
  background: "#13151b",
  text: "#f5eee0",
  muted: "#c3bcb2",
  border: "#776c60",
  activeBackground: "#f4be72",
  activeText: "#281b10",
  font: "Georgia, serif",
};

function Torch() {
  return (
    <svg
      viewBox="0 0 64 112"
      width="64"
      height="112"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M24 57h16l-4 49h-8Z" fill="#805339" stroke="#291e1b" strokeWidth="2" />
      <path d="M26 63h12M27 72h10M28 81h8"
        stroke="#be9365" strokeWidth="3" />
      <path d="M9 46h46l-9 20H18Z" fill="#454248" stroke="#a28b6f" strokeWidth="2" />
      <path d="M14 50h36" stroke="#e1b873" strokeWidth="3" />
      <path
        d="M32 49C3 47 13 23 22 17Q20 31 30 27Q41 16 33 2Q56 19 50 36Q47 48 32 49Z"
        fill="#df7836"
      />
      <path
        d="M32 47Q15 42 24 27Q28 36 34 27Q41 19 39 14Q52 38 32 47Z"
        fill="#ffc462"
      />
      <path d="M32 47Q23 41 33 31Q43 42 32 47Z" fill="#fff0b6" />
    </svg>
  );
}

function Campfire() {
  return (
    <svg
      viewBox="0 0 120 92"
      width="120"
      height="92"
      aria-hidden="true"
      focusable="false"
    >
      <ellipse cx="60" cy="78" rx="48" ry="9" fill="#f6a947" opacity=".13" />
      <path d="M24 64 93 82M96 64 27 82"
        stroke="#7d543b" strokeWidth="12" strokeLinecap="round" />
      <path d="M24 62 93 80M96 62 27 80"
        stroke="#b77b50" strokeWidth="4" strokeLinecap="round" />
      <path
        d="M60 68C24 65 28 37 43 25Q41 41 53 36Q68 21 58 4Q88 24 84 45Q84 65 60 68Z"
        fill="#db7935"
      />
      <path d="M59 67Q38 59 49 38Q57 47 65 27Q84 60 59 67Z" fill="#ffc160" />
      <path d="M59 65Q48 57 60 45Q74 58 59 65Z" fill="#fff2bb" />
      <circle cx="42" cy="14" r="2.5" fill="#ffbd65" />
      <circle cx="81" cy="13" r="2" fill="#ffdc96" />
    </svg>
  );
}

export default function DungeonPage() {
  const [tab, setTab] = useState<FeedTab>("algo");
  const feed = useFeed(tab, PAGE_SIZE);
  const interactions = usePostInteractions(feed.setPosts);
  const [step, setStep] = useState(0);
  const { posts, hasMore, loadMore, loading } = feed;
  const progress = useRef<HTMLDivElement>(null);
  const moved = useRef(false);

  const lastStep = Math.max(0, stepCount(posts.length) - 1);
  const currentStep = Math.min(step, lastStep);

  const goDeeper = useCallback(() => {
    if (currentStep >= lastStep) return;
    moved.current = true;
    setStep(deeper(currentStep, posts.length));
  }, [currentStep, lastStep, posts.length]);

  const goBack = useCallback(() => {
    if (currentStep === 0) return;
    moved.current = true;
    setStep(back(currentStep));
  }, [currentStep]);

  useEffect(() => {
    if (!loading && !feed.error && needsDigging(currentStep, posts.length, hasMore)) {
      loadMore();
    }
  }, [currentStep, posts.length, hasMore, loadMore, loading, feed.error]);

  useEffect(() => {
    if (step > lastStep && posts.length > 0) setStep(lastStep);
  }, [step, lastStep, posts.length]);

  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;

    const element = progress.current;
    if (!element) return;

    const rect = element.getBoundingClientRect();
    if (rect.top < 0 || rect.top > window.innerHeight * 0.4) {
      element.scrollIntoView({ block: "start", behavior: "instant" });
    }
  }, [currentStep]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        event.repeat
      ) return;

      if (
        event.target instanceof Element &&
        event.target.closest(
          'input, textarea, select, audio, video, [contenteditable="true"], '
          + '[role="tablist"], [role="menu"], [role="dialog"], [role="slider"]',
        )
      ) return;

      if (document.querySelector('[role="dialog"], dialog[open], .rs-more-panel')) return;

      if (event.key === "ArrowDown" || event.key === "ArrowRight") {
        event.preventDefault();
        goDeeper();
      } else if (event.key === "ArrowUp" || event.key === "ArrowLeft") {
        event.preventDefault();
        goBack();
      }
    };

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goDeeper, goBack]);

  const here = stepAt(currentStep);
  const post = here.kind === "room" ? posts[here.postIndex] : undefined;
  const depth = here.kind === "room" ? here.postIndex + 1 : here.read;
  const encounters = here.kind === "rest"
    ? REST_EVERY
    : (here.postIndex % REST_EVERY) + 1;
  const remaining = REST_EVERY - encounters;
  const picture = post?.image_urls?.[0] || post?.image_url;
  const goblin = post ? lurker(post) : null;

  return (
    <div className="dungeon-mode">
      <ModeShell
        title="Doomscroll Dungeon"
        theme={THEME}
        tab={tab}
        onTabChange={(next) => {
          setTab(next);
          setStep(0);
        }}
        feed={feed}
        settingsPath="/settings/algo"
        loadingText="Lighting a torch…"
        emptyText="The dungeon is empty. Go outside."
        hideLoadMore
        maxWidth={1120}
        subtitle={
          <div className="dungeon-subtitle">
            One post per room. A safe room after every {REST_EVERY} encounters.
          </div>
        }
      >
        <div className="dungeon-experience">
          <div className="dungeon-progress" ref={progress}>
            <div className="dungeon-progress-top">
              <strong data-testid="dungeon-depth">Depth {depth}</strong>
              <span aria-live="polite" aria-atomic="true">
                {here.kind === "rest"
                  ? "Safe room reached"
                  : remaining === 0
                    ? "Safe room next"
                    : `${remaining} ${remaining === 1 ? "room" : "rooms"} until safety`}
              </span>
            </div>

            <div
              className="dungeon-track"
              role="progressbar"
              aria-label="Progress to the safe room"
              aria-valuemin={0}
              aria-valuemax={REST_EVERY}
              aria-valuenow={encounters}
              aria-valuetext={`${encounters} of ${REST_EVERY} encounters`}
            >
              {Array.from({ length: REST_EVERY }, (_, index) => (
                <span
                  key={index}
                  data-lit={index < encounters}
                  data-current={index === encounters - 1 && here.kind === "room"}
                />
              ))}
            </div>

            <div className="dungeon-progress-bottom">
              <span>{encounters} of {REST_EVERY} encounters</span>
              <span>Safe room</span>
            </div>
          </div>

          <div className="dungeon-architecture" data-rest={here.kind === "rest"}>
            <div className="dungeon-torch dungeon-torch-left"><Torch /></div>
            <div className="dungeon-torch dungeon-torch-right"><Torch /></div>

            <div className="dungeon-arch">
              <div className="dungeon-keystone" aria-hidden="true" />

              {here.kind === "rest" ? (
                <section
                  data-testid="safe-room"
                  data-post-surface="dark"
                  aria-label="Safe room"
                  className="dungeon-room dungeon-rest"
                >
                  <Campfire />
                  <h2>A safe room</h2>
                  <p>
                    You&apos;ve read {here.read} posts on the way down.
                    The campfire is warm. This is a good place to stop.
                  </p>
                  <Link className="dungeon-leave" href="/">
                    Leave the dungeon
                  </Link>
                </section>
              ) : post ? (
                <section
                  key={post.id}
                  data-post-surface="dark"
                  data-testid="dungeon-room"
                  aria-label={roomName(post.id)}
                  className="dungeon-room"
                >
                  <div className="dungeon-room-heading">
                    <h2>{roomName(post.id)}</h2>
                    {goblin && <p className="dungeon-goblin">{goblin}</p>}
                  </div>

                  <div className="rs-post-byline dungeon-byline">
                    Scratched into the wall by{" "}
                    <Link className="keep-case" href={`/profile/${post.username}`}>@{post.username}</Link>
                  </div>

                  <SafePost
                    post={post}
                    index={depth - 1}
                    interactions={interactions}
                    variant="standard"
                    coverBackground="#343237"
                  >
                    {post.video_url ? (
                      <video
                        className="dungeon-media"
                        controls
                        playsInline
                        preload="metadata"
                        src={post.video_url}
                        poster={picture ? proxyIfNeeded(picture) : undefined}
                      />
                    ) : picture ? (
                      /* eslint-disable-next-line @next/next/no-img-element */
                      <img
                        className="dungeon-media"
                        src={proxyIfNeeded(picture)}
                        srcSet={srcSetFor(post.image_variants, picture, proxyIfNeeded)}
                        sizes={GALLERY_CELL_SIZES}
                        alt=""
                      />
                    ) : null}

                    {post.audio_url && (
                      <audio
                        className="dungeon-audio"
                        controls
                        preload="metadata"
                        src={post.audio_url}
                      />
                    )}

                    {post.text && <p className="dungeon-words keep-case">{post.text}</p>}
                  </SafePost>
                </section>
              ) : null}
            </div>
          </div>

          <nav className="dungeon-navigation" aria-label="Room navigation">
            <button type="button" onClick={goBack} disabled={currentStep === 0}>
              <span aria-hidden="true">↑</span> Back up
            </button>
            <button
              type="button"
              className="dungeon-deeper"
              onClick={goDeeper}
              disabled={currentStep >= lastStep}
            >
              Go deeper <span aria-hidden="true">↓</span>
            </button>
          </nav>

          {currentStep >= lastStep && (
            <div className="dungeon-end" role="status">
              {loading
                ? "Lighting the next room…"
                : hasMore
                  ? <button type="button" onClick={loadMore}>Load more</button>
                  : "You’ve reached the last room."}
            </div>
          )}
        </div>
      </ModeShell>
    </div>
  );
}
