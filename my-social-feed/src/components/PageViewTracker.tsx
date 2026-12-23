"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { flushPageViews, trackPageView } from "@/lib/pageViews";
import { flushMoments } from "@/lib/readingMoments";

/**
 * Counts a page view on every route change; sends what's queued when the tab
 * is hidden or the page unloads. Both: Chromium doesn't report "hidden" when
 * a link leaves the site in the same tab, and that view was being lost.
 */
function flushAll() {
  flushPageViews();
  flushMoments();
}

export default function PageViewTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname) trackPageView(pathname);
  }, [pathname]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") flushAll();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flushAll);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flushAll);
    };
  }, []);

  return null;
}
