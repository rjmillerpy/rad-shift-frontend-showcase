"use client";
import React, { useState } from "react";
import Link from "next/link";
import api from "@/lib/api";

type Props = {
  widgetId: number;
  title: string;
  signedIn: boolean;
  accent: string;
  border: string;
};

type State = { kind: "closed" } | { kind: "writing" } | { kind: "sending" } | { kind: "done" } | { kind: "error"; message: string };

/** Share a store widget as a post: the post plays the widget inside it. */
export default function ShareAsPost({ widgetId, title, signedIn, accent, border }: Props) {
  const [state, setState] = useState<State>({ kind: "closed" });
  const [text, setText] = useState(`Playing ${title}`);

  if (!signedIn) {
    return <Link href="/login" style={{ fontSize: 14, color: accent }}>Log in to share as a post</Link>;
  }
  if (state.kind === "closed") {
    return (
      <button type="button" onClick={() => setState({ kind: "writing" })}
        style={{ padding: "8px 16px", borderRadius: 8, border: `1px solid ${accent}`, background: "transparent", color: accent, cursor: "pointer", fontSize: 14, fontFamily: "inherit" }}>
        Share as post
      </button>
    );
  }
  if (state.kind === "done") {
    return (
      <p role="status" style={{ margin: 0, fontSize: 14 }}>
        Posted. <Link href="/profile" style={{ color: accent }}>See it on your profile</Link>
      </p>
    );
  }

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = new FormData();
    form.append("text", text.trim());
    form.append("widget_id", String(widgetId));
    setState({ kind: "sending" });
    try {
      await api.post("/posts/add", form, { headers: { "Content-Type": "multipart/form-data" } });
      setState({ kind: "done" });
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
      setState({ kind: "error", message: typeof detail === "string" ? detail : "Couldn't share it. Try again." });
    }
  };

  return (
    <form onSubmit={send} aria-label="Share as a post" style={{ display: "grid", gap: 8, width: "100%", maxWidth: 480 }}>
      <textarea aria-label="Say something about it" value={text} onChange={(e) => setText(e.target.value)} rows={3}
        style={{ padding: 8, borderRadius: 8, border: `1px solid ${border}`, fontFamily: "inherit", fontSize: 14, resize: "vertical" }} />
      <div style={{ display: "flex", gap: 8 }}>
        <button type="submit" disabled={state.kind === "sending" || text.trim() === ""}
          style={{ padding: "8px 16px", borderRadius: 8, border: "none", background: accent, color: "#fff", cursor: "pointer", fontSize: 14, fontFamily: "inherit" }}>
          {state.kind === "sending" ? "Posting…" : "Post"}
        </button>
        <button type="button" onClick={() => setState({ kind: "closed" })}
          style={{ padding: "8px 16px", borderRadius: 8, border: `1px solid ${border}`, background: "transparent", cursor: "pointer", fontSize: 14, fontFamily: "inherit" }}>
          Cancel
        </button>
      </div>
      {state.kind === "error" && <p role="alert" style={{ margin: 0, color: "#c0392b", fontSize: 14 }}>{state.message}</p>}
    </form>
  );
}
