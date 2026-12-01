"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { flushPageViews, trackPageView } from "@/lib/pageViews";

/**
 * Counts a page view on every route change; sends what's queued when the tab
 * is hidden or the page unloads. Both: Chromium doesn't report "hidden" when
 * a link leaves the site in the same tab, and that view was being lost.
 */
export default function PageViewTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname) trackPageView(pathname);
  }, [pathname]);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") flushPageViews();
    };
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("pagehide", flushPageViews);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("pagehide", flushPageViews);
    };
  }, []);

  return null;
}
