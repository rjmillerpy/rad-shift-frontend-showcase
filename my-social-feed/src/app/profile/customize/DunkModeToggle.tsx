"use client";
import React, { useEffect, useState } from "react";
import api from "@/lib/api";

/** Opt in to Dunk mode: a dunk plays when you're ratioed or ratio someone, and you can earn the Ratio badge. */
export default function DunkModeToggle() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [status, setStatus] = useState("");

  useEffect(() => {
    api.get("/posts/dunk-mode").then((res) => setEnabled(Boolean(res.data.enabled))).catch(() => setStatus("Couldn't load Dunk mode."));
  }, []);

  const toggle = async (next: boolean) => {
    try {
      await api.put("/posts/dunk-mode", { enabled: next });
      setEnabled(next);
      setStatus(next ? "Dunk mode on. 🏀" : "Dunk mode off.");
    } catch {
      setStatus("Couldn't change Dunk mode.");
    }
  };

  return (
    <fieldset style={{ border: "1px solid #ccd", borderRadius: 8, padding: 12 }}>
      <legend style={{ fontWeight: 600 }}>Dunk mode</legend>
      <label style={{ display: "flex", gap: 8, alignItems: "flex-start", fontSize: 14 }}>
        <input type="checkbox" checked={Boolean(enabled)} disabled={enabled === null} onChange={(e) => void toggle(e.target.checked)} />
        <span>
          Play a dunk when you get ratioed (more replies than likes, at least 10 replies) or your reply
          out-likes a post you ratioed. Also shows the 🏀 Ratio badge on your profile when you&apos;ve earned it.
        </span>
      </label>
      <p role="status" style={{ margin: "6px 0 0", fontSize: 13, minHeight: "1.2em" }}>{status}</p>
    </fieldset>
  );
}
