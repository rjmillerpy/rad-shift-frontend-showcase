"use client";
import React, { useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";

type Props = Readonly<{ widgetId: number; accent: string }>;

/** Put this store widget in your story for a day; viewers can play it there. */
export default function AddToStory({ widgetId, accent }: Props) {
  const [status, setStatus] = useState<"idle" | "sending" | "done">("idle");
  const [message, setMessage] = useState("");

  const add = async () => {
    const form = new FormData();
    form.append("widget_id", String(widgetId));
    setStatus("sending");
    try {
      await api.post("/stories", form, { headers: { "Content-Type": "multipart/form-data" } });
      setStatus("done");
      setMessage("Added to your story for 24 hours.");
    } catch (err) {
      setStatus("idle");
      setMessage(errorDetail(err, "Couldn't add it to your story."));
    }
  };

  return (
    <span style={{ display: "inline-flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
      <button type="button" onClick={() => void add()} disabled={status !== "idle"}
        style={{ padding: "8px 16px", borderRadius: 8, border: `1px solid ${accent}`, background: "transparent", color: accent, cursor: "pointer", fontSize: 14, fontFamily: "inherit" }}>
        {status === "sending" ? "Adding…" : "Add to your story"}
      </button>
      <span role="status" style={{ fontSize: 14 }}>{message}</span>
    </span>
  );
}
