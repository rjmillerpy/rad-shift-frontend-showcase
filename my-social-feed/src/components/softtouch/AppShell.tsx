"use client";

import { useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { usePathname } from "next/navigation";
import { usePageHasShell } from "./shellPresence";

/**
 * Holds the shell's space (the body's padding follows .st-shell) from the
 * first paint, so the page doesn't jump when the shell itself arrives.
 */
function ShellSpace() {
  return <div className="st-shell" data-shell-space="" style={{ display: "none" }} />;
}

// Fetched only where it is shown: the sign-in pages never download it.
const FloatingButtons = dynamic(() => import("@/components/FloatingButtons"), {
  ssr: false,
  loading: ShellSpace,
});

/**
 * Pages that keep no shell: Amble draws its own world, the sign-in pages
 * stay bare, Ledger stays plain on purpose (looking like real work is the
 * joke), /design is a test bench, and the widget sandbox is embedded.
 */
const WITHOUT_SHELL = [
  /^\/amble(\/|$)/,
  /^\/(login|signup|verify)(\/|$)/,
  /^\/ledger(\/|$)/,
  /^\/design(\/|$)/,
  /^\/widgets\/[^/]+\/sandbox(\/|$)/,
];

const never = () => () => {};

export function shellWanted(pathname: string): boolean {
  return !WITHOUT_SHELL.some((pattern) => pattern.test(pathname));
}

/** The app-wide shell for pages that do not render their own. */
export default function AppShell() {
  const pathname = usePathname?.() ?? "/";
  const pageHasShell = usePageHasShell();
  // Browser only: during hydration the page's own shell has not registered
  // yet, and drawing this one first would flash a second rail.
  const hydrated = useSyncExternalStore(never, () => true, () => false);

  if (pageHasShell || !shellWanted(pathname)) return null;
  if (!hydrated) return <ShellSpace />;
  return <FloatingButtons appWide />;
}
