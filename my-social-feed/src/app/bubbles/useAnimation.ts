"use client";

import { useEffect, useMemo, useState } from "react";
import type { Post } from "@/types/post";
import type { Bubble, BubbleSettings, ProfileBubbleState, TopicDef, ViewportSize } from "./types";
import { seededRandom } from "./orbit";
import {
  BUBBLE_SEED,
  CAROUSEL_ROTATE_MS,
  CUSTOM_TOPIC_COLORS,
  FEED_TOPICS,
  GENERAL_TOPICS,
  PROFILE_BUBBLE_SIZE,
} from "./constants";

const FEED_BUBBLE_SIZE = 90;
const TOPIC_BUBBLE_MIN_SIZE = 70;
const TOPIC_BUBBLE_SIZE_VARIATION = 20;
const BUBBLE_MIN_SPEED = 0.15;
const BUBBLE_MAX_SPEED = 0.40;
const NORMAL_ANIMATION_MULT = 0.4;
const FOCUS_TIMER_TICK_MS = 1000;

function stageSize(): ViewportSize {
  const { paddingLeft, paddingRight } = getComputedStyle(document.body);
  const reserved = (Number.parseFloat(paddingLeft) || 0)
    + (Number.parseFloat(paddingRight) || 0);

  return { w: window.innerWidth - reserved, h: window.innerHeight };
}

export function useViewportDimensions(): ViewportSize {
  const [dimensions, setDimensions] = useState<ViewportSize>({ w: 800, h: 600 });

  useEffect(() => {
    const handleResize = () => setDimensions(stageSize());
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  return dimensions;
}

export function useAllTopics(dimensions: ViewportSize, settings: BubbleSettings): Bubble[] {
  return useMemo(() => {
    const rand = seededRandom(BUBBLE_SEED);
    const hiddenSet = new Set(settings.hidden_topics.map((t) => t.toLowerCase()));

    const customTopics: TopicDef[] = settings.custom_topics
      .filter((t) => !hiddenSet.has(t.toLowerCase()))
      .map((t, i) => ({
        label: t,
        color: CUSTOM_TOPIC_COLORS[i % CUSTOM_TOPIC_COLORS.length],
      }));

    const combined: TopicDef[] = [
      ...FEED_TOPICS.map((t) => ({ ...t, isFeed: true })),
      ...GENERAL_TOPICS
        .filter((t) => !hiddenSet.has(t.label.toLowerCase()))
        .map((t) => ({ ...t, isFeed: false })),
      ...customTopics,
    ];

    return combined.map((topic): Bubble => {
      const size = topic.isFeed
        ? FEED_BUBBLE_SIZE
        : TOPIC_BUBBLE_MIN_SIZE + rand() * TOPIC_BUBBLE_SIZE_VARIATION;

      const padding = size;
      const angle = rand() * Math.PI * 2;
      const speed = BUBBLE_MIN_SPEED + rand() * (BUBBLE_MAX_SPEED - BUBBLE_MIN_SPEED);

      return {
        ...topic,
        isFeed: !!topic.isFeed,
        x: padding + rand() * (dimensions.w - padding * 2),
        y: padding + rand() * (dimensions.h - padding * 2),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size,
      };
    });
  }, [dimensions.w, dimensions.h, settings.custom_topics, settings.hidden_topics]);
}

type UseBubbleAnimationOptions = {
  dimensions: ViewportSize;
  initialBubbles: Bubble[];
  isZoomed: boolean;
};

/**
 * The overview is hidden while exploring posts. Stop its animation entirely
 * so it cannot cause the feed page to render on every physics frame.
 */
export function useBubbleAnimation({
  dimensions, initialBubbles, isZoomed,
}: UseBubbleAnimationOptions) {
  const [bubbles, setBubbles] = useState<Bubble[]>(initialBubbles);
  const [profileBubble, setProfileBubble] = useState<ProfileBubbleState>({
    x: 100, y: 100, vx: 0.2, vy: 0.15,
  });

  useEffect(() => {
    setBubbles(initialBubbles);
  }, [initialBubbles]);

  useEffect(() => {
    if (isZoomed || typeof requestAnimationFrame !== "function") return;

    const media = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let frame: number | null = null;
    let disposed = false;

    function stop() {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
    }

    function animate() {
      frame = null;
      if (disposed || document.hidden || media?.matches) return;

      setBubbles((prev) =>
        prev.map((b) => step(b, b.size, dimensions, NORMAL_ANIMATION_MULT)),
      );

      setProfileBubble((pb) =>
        step(pb, PROFILE_BUBBLE_SIZE, dimensions, NORMAL_ANIMATION_MULT),
      );

      frame = requestAnimationFrame(animate);
    }

    function sync() {
      stop();

      if (!disposed && !document.hidden && !media?.matches) {
        frame = requestAnimationFrame(animate);
      }
    }

    sync();
    document.addEventListener("visibilitychange", sync);

    if (media?.addEventListener) {
      media.addEventListener("change", sync);
    } else {
      media?.addListener?.(sync);
    }

    return () => {
      disposed = true;
      stop();
      document.removeEventListener("visibilitychange", sync);

      if (media?.removeEventListener) {
        media.removeEventListener("change", sync);
      } else {
        media?.removeListener?.(sync);
      }
    };
  }, [dimensions, isZoomed]);

  return { bubbles, profileBubble };
}

export function useCarouselAutoRotate(posts: Post[]) {
  const [carouselIndex, setCarouselIndex] = useState<Record<number, number>>({});

  useEffect(() => {
    const galleries = posts.filter((p) => p.image_urls && p.image_urls.length > 1);
    if (!galleries.length) return;

    const interval = setInterval(() => {
      if (document.hidden) return;

      setCarouselIndex((prev) => {
        const next = { ...prev };

        galleries.forEach((p) => {
          if (p.image_urls && p.image_urls.length > 1) {
            next[p.id] = ((next[p.id] || 0) + 1) % p.image_urls.length;
          }
        });

        return next;
      });
    }, CAROUSEL_ROTATE_MS);

    return () => clearInterval(interval);
  }, [posts]);

  return { carouselIndex, setCarouselIndex };
}

export function useFocusTimer(active: boolean) {
  const [focusTimer, setFocusTimer] = useState(0);

  useEffect(() => {
    if (!active) return;

    const interval = setInterval(
      () => setFocusTimer((t) => t + 1),
      FOCUS_TIMER_TICK_MS,
    );

    return () => clearInterval(interval);
  }, [active]);

  return { focusTimer, setFocusTimer };
}

type Drifter = { x: number; y: number; vx: number; vy: number };

function step<T extends Drifter>(
  drift: T,
  size: number,
  view: ViewportSize,
  speedMult: number,
): T {
  let nx = drift.x + drift.vx * speedMult;
  let ny = drift.y + drift.vy * speedMult;
  let nvx = drift.vx;
  let nvy = drift.vy;
  const half = size / 2;

  if (nx < half || nx > view.w - half) nvx = -nvx;
  if (ny < half || ny > view.h - half) nvy = -nvy;

  nx = Math.max(half, Math.min(view.w - half, nx));
  ny = Math.max(half, Math.min(view.h - half, ny));

  return { ...drift, x: nx, y: ny, vx: nvx, vy: nvy };
}
