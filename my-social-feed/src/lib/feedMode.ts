// The feed modes the backend accepts in X-Feed-Mode (app/web_analytics/constants.py).
export const FEED_MODES = new Set([
  "lame", "bubbles", "chronicle", "agora", "mosaic", "ledger", "amble", "post", "profile", "search", "trends",
]);

/** The feed mode a page belongs to, from its path ("/ledger/x" is "ledger"); null elsewhere. */
export function feedModeOf(pathname: string): string | null {
  const first = pathname.split("/").filter(Boolean)[0] ?? "";
  return FEED_MODES.has(first) ? first : null;
}
