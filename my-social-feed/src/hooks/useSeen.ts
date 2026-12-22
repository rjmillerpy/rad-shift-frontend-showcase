"use client";

import { useCallback } from "react";
import { markSeen } from "@/lib/seenPosts";
import { accountOf } from "@/lib/session";

interface Watch {
  postId: number;
  timer?: ReturnType<typeof setTimeout>;
}

const watches = new Map<Element, Watch>();
let observer: IntersectionObserver | undefined;

function cancel(watch: Watch) {
  clearTimeout(watch.timer);
  watch.timer = undefined;
}

function remove(element: Element) {
  const watch = watches.get(element);
  if (!watch) return;
  cancel(watch);
  watches.delete(element);
  observer?.unobserve(element);
  if (!watches.size) {
    observer?.disconnect();
    observer = undefined;
    document.removeEventListener("visibilitychange", onVisibilityChange);
  }
}

function onVisibilityChange() {
  // A background tab interrupts the continuous second, even without scrolling.
  observer?.disconnect();
  for (const [element, watch] of watches) {
    cancel(watch);
    if (!document.hidden) observer?.observe(element);
  }
}

function onIntersection(entries: IntersectionObserverEntry[]) {
  for (const entry of entries) {
    const element = entry.target;
    const watch = watches.get(element);
    if (!watch) continue;
    // Half the post on screen, or, for a post taller than two screens, half the screen filled by it.
    const fillsHalfTheScreen = (entry.intersectionRect?.height ?? 0) >= (entry.rootBounds?.height ?? Infinity) / 2;
    if (document.hidden || !entry.isIntersecting || (entry.intersectionRatio < 0.5 && !fillsHalfTheScreen)) {
      cancel(watch);
      continue;
    }
    if (watch.timer !== undefined) continue;

    const token = localStorage.getItem("token");
    if (!token) continue;
    const reader = accountOf(token);
    watch.timer = setTimeout(() => {
      watch.timer = undefined;
      const current = localStorage.getItem("token");
      if (document.hidden || !current || accountOf(current) !== reader) return;
      remove(element);
      markSeen(watch.postId);
    }, 1000);
  }
}

export function useSeen(postId: number | null) {
  return useCallback((element: Element | null) => {
    if (!element || postId === null || typeof IntersectionObserver === "undefined") return;

    if (!observer) {
      // 0.5 for ordinary posts; the finer steps let a very tall post report as it fills the screen.
      observer = new IntersectionObserver(onIntersection, { threshold: [0, 0.1, 0.2, 0.3, 0.4, 0.5] });
      document.addEventListener("visibilitychange", onVisibilityChange);
    }
    watches.set(element, { postId });
    if (!document.hidden) observer.observe(element);

    // React 19 runs ref cleanup on unmount and when a mode swaps posts in place.
    return () => remove(element);
  }, [postId]);
}
