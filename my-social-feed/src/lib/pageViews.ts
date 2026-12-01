import { API_URL } from "./config";

/**
 * Cookieless page views (backend app/web_analytics/). Paths are queued and sent
 * in batches with navigator.sendBeacon, which survives the tab closing.
 * A beacon can only send a "simple" request, so the JSON goes as text/plain,
 * and it carries no Authorization header: a view is never tied to an account.
 */
const FLUSH_MS = 10_000;
const MAX_BATCH = 25; // the backend's MAX_EVENTS_PER_BATCH
const ENDPOINT = `${API_URL}/analytics/page-views`;

let queue: string[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

export function trackPageView(path: string): void {
  queue.push(path);
  if (queue.length >= MAX_BATCH) {
    flushPageViews();
  } else if (timer === null) {
    timer = setTimeout(flushPageViews, FLUSH_MS);
  }
}

export function flushPageViews(): void {
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }
  while (queue.length > 0) {
    const batch = queue.slice(0, MAX_BATCH);
    queue = queue.slice(MAX_BATCH);
    // Best effort: a refused or failed beacon is simply a view not counted.
    navigator.sendBeacon?.(ENDPOINT, JSON.stringify({ paths: batch }));
  }
}
