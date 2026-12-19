"use client";
import React from "react";
import { FONT_LABELS, FONT_STACKS, contrastRatio, isHexColour, themeProblems } from "@/lib/profileTheme";
import type { ProfileFont, ProfileTheme } from "@/types/profile";

type ColourKey = "background" | "card" | "text" | "accent";

const COLOUR_FIELDS: ReadonlyArray<{ key: ColourKey; label: string; hint: string }> = [
  { key: "background", label: "Page", hint: "behind everything" },
  { key: "card", label: "Card", hint: "behind your text" },
  { key: "text", label: "Text", hint: "your bio and name" },
  { key: "accent", label: "Accent", hint: "links, headings, the border" },
];

type Props = Readonly<{
  theme: ProfileTheme;
  onChange: (theme: ProfileTheme) => void;
}>;

/** Colour pickers and a font list, with the contrast problems the server would refuse. */
export default function ThemeEditor({ theme, onChange }: Props) {
  const problems = themeProblems(theme);
  const set = (key: ColourKey, value: string) => {
    if (isHexColour(value)) onChange({ ...theme, [key]: value.toLowerCase() });
  };

  return (
    <fieldset style={{ border: "1px solid #ccd", borderRadius: 8, padding: 12 }}>
      <legend style={{ fontWeight: 600 }}>Colours and font</legend>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 10 }}>
        {COLOUR_FIELDS.map(({ key, label, hint }) => (
          <label key={key} style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 14 }}>
            <span>{label} <span style={{ color: "var(--muted)", fontSize: 12 }}>({hint})</span></span>
            <input type="color" value={theme[key]} onChange={(e) => set(key, e.target.value)}
              aria-label={`${label} colour`} style={{ width: "100%", height: 36, padding: 0, border: "1px solid #99a", borderRadius: 6 }} />
          </label>
        ))}
      </div>
      <label style={{ display: "flex", flexDirection: "column", gap: 4, marginTop: 10, fontSize: 14 }}>
        Font
        <select value={theme.font} onChange={(e) => onChange({ ...theme, font: e.target.value as ProfileFont })}
          style={{ padding: 6, borderRadius: 6, fontFamily: FONT_STACKS[theme.font] }}>
          {(Object.keys(FONT_LABELS) as ProfileFont[]).map((font) => (
            <option key={font} value={font} style={{ fontFamily: FONT_STACKS[font] }}>{FONT_LABELS[font]}</option>
          ))}
        </select>
      </label>
      <p style={{ fontSize: 12, color: "var(--muted)", margin: "10px 0 0" }}>
        Text on card: {contrastRatio(theme.text, theme.card).toFixed(1)}:1 · Accent on card: {contrastRatio(theme.accent, theme.card).toFixed(1)}:1
      </p>
      {problems.length > 0 && (
        <ul role="alert" style={{ color: "var(--ink)", fontSize: 13, margin: "6px 0 0", paddingLeft: 18 }}>
          {problems.map((problem) => <li key={problem}>{problem}.</li>)}
        </ul>
      )}
    </fieldset>
  );
}
