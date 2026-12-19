"use client";
import React, { useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import { STORY_BACKGROUNDS } from "@/types/story";
import StoryViewer from "./StoryViewer";

export const STORY_TEXT_MAX = 280;

type Props = Readonly<{ username: string }>;

/**
 * Post a story: words on a background, a picture, or both. Stories stay up
 * for a day. A widget from the store goes in from its store page ("Add to
 * your story").
 */
export default function StoryComposer({ username }: Props) {
  const [text, setText] = useState("");
  const [background, setBackground] = useState("midnight");
  const [image, setImage] = useState<File | null>(null);
  const [status, setStatus] = useState("");
  const [sending, setSending] = useState(false);
  const [viewing, setViewing] = useState(false);
  const [fileKey, setFileKey] = useState(0);

  const post = async (e: React.FormEvent) => {
    e.preventDefault();
    const form = new FormData();
    if (text.trim()) form.append("text", text.trim());
    form.append("background", background);
    if (image) form.append("image", image);
    setSending(true);
    try {
      await api.post("/stories", form, { headers: { "Content-Type": "multipart/form-data" } });
      setText("");
      setImage(null);
      setFileKey((k) => k + 1);
      setStatus("Posted. It's up for 24 hours.");
    } catch (err) {
      setStatus(errorDetail(err, "Couldn't post the story."));
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={post} aria-label="Post a story" style={{ border: "1px solid #ccd", borderRadius: 8, padding: 12, display: "grid", gap: 10 }}>
      <h2 style={{ margin: 0, fontSize: 16 }}>Stories</h2>
      <p style={{ margin: 0, fontSize: 13, color: "var(--muted)" }}>Up for 24 hours, then gone. You can see who watched each one.</p>
      <label style={{ display: "grid", gap: 4, fontSize: 14 }}>
        What&apos;s happening?
        <textarea value={text} maxLength={STORY_TEXT_MAX} rows={3} onChange={(e) => setText(e.target.value)}
          style={{ padding: 8, borderRadius: 8, border: "1px solid #ccd", fontFamily: "inherit", fontSize: 14, resize: "vertical" }} />
      </label>
      <span style={{ fontSize: 12, color: "var(--muted)" }}>{text.length}/{STORY_TEXT_MAX}</span>
      <fieldset style={{ border: "none", padding: 0, margin: 0 }}>
        <legend style={{ fontSize: 14, marginBottom: 4 }}>Background</legend>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
          {Object.entries(STORY_BACKGROUNDS).map(([name, colour]) => (
            <label key={name} title={name} style={{ cursor: "pointer" }}>
              <input type="radio" name="story-background" value={name} checked={background === name}
                onChange={() => setBackground(name)} aria-label={name}
                style={{ position: "absolute", opacity: 0, width: 1, height: 1 }} />
              <span aria-hidden="true" style={{ display: "block", width: 28, height: 28, borderRadius: 999, background: colour,
                outline: background === name ? "3px solid #3557c4" : "1px solid #ccd", outlineOffset: 2 }} />
            </label>
          ))}
        </div>
      </fieldset>
      <label style={{ display: "grid", gap: 4, fontSize: 14 }}>
        Picture (optional)
        <input key={fileKey} type="file" accept="image/jpeg,image/png,image/gif,image/webp"
          onChange={(e) => setImage(e.target.files?.[0] ?? null)} />
      </label>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        <button type="submit" disabled={sending || (!text.trim() && !image)}>{sending ? "Posting…" : "Post story"}</button>
        <button type="button" onClick={() => setViewing(true)}>See your stories</button>
        <span role="status" style={{ fontSize: 13 }}>{status}</span>
      </div>
      {viewing && <StoryViewer username={username} onClose={() => setViewing(false)} />}
    </form>
  );
}
