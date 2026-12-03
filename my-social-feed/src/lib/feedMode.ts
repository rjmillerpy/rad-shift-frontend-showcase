import { FEED_MODE_LIST } from "@/lib/feedModes";

// What the backend accepts in X-Feed-Mode (app/web_analytics/constants.py):
// the feed modes, the classic feed, and the pages posts are read on.
export const FEED_MODES = new Set([
  ...FEED_MODE_LIST.map((mode) => mode.key), "lame", "post", "profile", "search", "trends",
]);

/** The feed mode a page belongs to, from its path ("/ledger/x" is "ledger"); null elsewhere. */
export function feedModeOf(pathname: string): string | null {
  const first = pathname.split("/").filter(Boolean)[0] ?? "";
  return FEED_MODES.has(first) ? first : null;
}
