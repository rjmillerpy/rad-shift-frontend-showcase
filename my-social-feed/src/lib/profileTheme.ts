/**
 * Profile themes: font stacks, contrast checks and the CSS variables a themed
 * profile uses. The server checks every theme the same way
 * (app/profile/theme.py); these copies let the editor explain a problem as the
 * colours change, before anything is saved.
 */
import type React from "react";
import type { ProfileFont, ProfileTheme } from "@/types/profile";

/** Each font name maps to fonts already on the reader's device: nothing is downloaded. */
export const FONT_STACKS: Record<ProfileFont, string> = {
  system: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif",
  serif: "Georgia, 'Times New Roman', serif",
  mono: "ui-monospace, 'SF Mono', Menlo, Consolas, monospace",
  rounded: "ui-rounded, 'Arial Rounded MT Bold', 'Trebuchet MS', sans-serif",
  typewriter: "'American Typewriter', 'Courier New', Courier, monospace",
};

export const FONT_LABELS: Record<ProfileFont, string> = {
  system: "Clean (system)",
  serif: "Classic serif",
  mono: "Code",
  rounded: "Rounded",
  typewriter: "Typewriter",
};

/** The site's own look, used until someone saves a theme. */
export const DEFAULT_THEME: ProfileTheme = {
  background: "#f4f4f8",
  card: "#ffffff",
  text: "#222222",
  accent: "#3557c4",
  font: "system",
};

// WCAG 2.1 AA, as app/profile/constants.py.
export const MIN_TEXT_CONTRAST = 4.5;
export const MIN_ACCENT_CONTRAST = 3;

const HEX_COLOUR = /^#[0-9a-fA-F]{6}$/;
const SRGB_LINEAR_LIMIT = 0.03928;

export function isHexColour(value: unknown): value is string {
  return typeof value === "string" && HEX_COLOUR.test(value);
}

function channel(hex: string, offset: number): number {
  const srgb = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
  return srgb <= SRGB_LINEAR_LIMIT ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  return 0.2126 * channel(hex, 1) + 0.7152 * channel(hex, 3) + 0.0722 * channel(hex, 5);
}

/** WCAG contrast ratio, 1 (same colour) to 21 (black on white). */
export function contrastRatio(first: string, second: string): number {
  const [lighter, darker] = [relativeLuminance(first), relativeLuminance(second)].sort((a, b) => b - a);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Why a theme would be hard to read, in the server's words; empty when it passes. */
export function themeProblems(theme: ProfileTheme): string[] {
  const problems: string[] = [];
  if (contrastRatio(theme.text, theme.card) < MIN_TEXT_CONTRAST) {
    problems.push(`The text colour needs more contrast with the card colour (at least ${MIN_TEXT_CONTRAST}:1)`);
  }
  if (contrastRatio(theme.accent, theme.card) < MIN_ACCENT_CONTRAST) {
    problems.push(`The accent colour needs more contrast with the card colour (at least ${MIN_ACCENT_CONTRAST}:1)`);
  }
  return problems;
}

/** The theme to draw: the saved one if every value is well formed, else the default. */
export function safeTheme(theme: ProfileTheme | null | undefined): ProfileTheme {
  if (!theme) return DEFAULT_THEME;
  const coloursOk = [theme.background, theme.card, theme.text, theme.accent].every(isHexColour);
  const fontOk = Object.prototype.hasOwnProperty.call(FONT_STACKS, theme.font);
  return coloursOk && fontOk ? theme : DEFAULT_THEME;
}

/** CSS variables for a themed profile page (--profile-bg and friends). */
export function themeVariables(theme: ProfileTheme | null | undefined): React.CSSProperties {
  const safe = safeTheme(theme);
  return {
    "--profile-bg": safe.background,
    "--profile-card": safe.card,
    "--profile-text": safe.text,
    "--profile-accent": safe.accent,
    "--profile-font": FONT_STACKS[safe.font],
  } as React.CSSProperties;
}
