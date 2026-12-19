import { useLayoutEffect, useSyncExternalStore } from "react";

/**
 * How many pages have put their own app shell (FloatingButtons) on screen.
 *
 * Twenty-odd pages render the shell themselves, some with their own options
 * (no composer, top bar only on chats). The root layout's AppShell fills in
 * for every other page, and steps aside while a page's own shell is mounted,
 * so no page goes without navigation and none shows two.
 */
let mounted = 0;
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function changed(by: number): void {
  mounted += by;
  listeners.forEach((listener) => listener());
}

/** Called by a page's own shell while it is on screen. */
export function useRegisterPageShell(active: boolean): void {
  useLayoutEffect(() => {
    if (!active) return;
    changed(1);
    return () => changed(-1);
  }, [active]);
}

/** Whether some page's own shell is on screen. */
export function usePageHasShell(): boolean {
  return useSyncExternalStore(subscribe, () => mounted > 0, () => false);
}
