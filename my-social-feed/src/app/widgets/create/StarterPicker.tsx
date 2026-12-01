"use client";
import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import { opensInEditor, type Starter } from "@/lib/widgetStarters";
import { WIDGET_THEME } from "../theme";

type Props = { onPick: (starter: Starter) => void };

const { card, border, textPrimary, textSecondary } = WIDGET_THEME;

/** Working widgets to start from; each one opens in the editor's panels. */
export default function StarterPicker({ onPick }: Readonly<Props>) {
  const [starters, setStarters] = useState<Starter[]>([]);

  useEffect(() => {
    api.get("/widgets/templates")
      .then((res) => setStarters((res.data.templates ?? []).filter(opensInEditor)))
      .catch((err) => console.error("Failed to load starter widgets:", err));
  }, []);

  if (starters.length === 0) return null;
  return (
    <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingTop: 8, alignItems: "center" }}>
      <span style={{ fontSize: 12, color: textSecondary, flexShrink: 0 }}>Starters:</span>
      {starters.map((starter) => (
        <button
          key={starter.name}
          onClick={() => onPick(starter)}
          title={starter.description}
          style={{
            background: card, border: `1px solid ${border}`, borderRadius: 6, padding: "6px 12px", cursor: "pointer",
            color: textPrimary, fontFamily: "inherit", whiteSpace: "nowrap", fontSize: 12, flexShrink: 0,
          }}
        >
          <span style={{ marginRight: 4 }}>{starter.icon_emoji}</span>{starter.name}
        </button>
      ))}
    </div>
  );
}
