import { API_URL } from "./config";
import { feedModeOf } from "./feedMode";

/**
 * Reading moments (backend app/web_analytics/, POST /analytics/moments): a long
 * read opened or finished, and a stopping point reached and what the reader
 * chose there. Cookieless and account-free like page views: sent with
 * navigator.sendBeacon as text/plain, so no Authorization header goes with them.
 */
export type ReadingMoment =
  | "read_opened"
  | "read_finished"
  | "stop_reached"
  | "stop_left"
  | "stop_more";

const FLUSH_MS = 10_000;
const MAX_BATCH = 25; // the backend's MAX_EVENTS_PER_BATCH
const ENDPOINT = `${API_URL}/analytics/moments`;

let queue: { moment: ReadingMoment; mode: string | null }[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;

export function trackMoment(moment: ReadingMoment): void {
  queue.push({ moment, mode: feedModeOf(window.location.pathname) });
  if (queue.length >= MAX_BATCH) {
    flushMoments();
  } else if (timer === null) {
    timer = setTimeout(flushMoments, FLUSH_MS);
  }
}

export function flushMoments(): void {
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }
  while (queue.length > 0) {
    const batch = queue.slice(0, MAX_BATCH);
    queue = queue.slice(MAX_BATCH);
    // Best effort: a refused or failed beacon is simply a moment not counted.
    navigator.sendBeacon?.(ENDPOINT, JSON.stringify({ moments: batch }));
  }
}
