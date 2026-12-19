import { useLayoutEffect } from "react";

export const SAMPLE_SHEET_ID = "softtouch-samples";
export const SAMPLE_SHEET_HREF = "/softtouch/samples.css";

/**
 * Adds the material swatch styles (74 KB) the first time something shows
 * swatches: the material switcher in the settings menu, and /design. Every
 * other page never downloads them. Safe to call many times.
 */
export function ensureSampleSheet(): void {
  if (typeof document === "undefined" || document.getElementById(SAMPLE_SHEET_ID)) return;
  const link = document.createElement("link");
  link.id = SAMPLE_SHEET_ID;
  link.rel = "stylesheet";
  link.href = SAMPLE_SHEET_HREF;
  document.head.appendChild(link);
}

/** For components that draw swatches. */
export function useSampleSheet(): void {
  useLayoutEffect(ensureSampleSheet, []);
}
