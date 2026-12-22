"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import ReportButton from "@/components/ReportButton";
import WidgetEmbed from "@/components/WidgetEmbed";
import type { Story } from "@/types/story";

export const STORY_SHOW_MS = 6000;

type Viewer = { username: string; viewed_at: number };
type Props = Readonly<{ username: string; onClose: (stories: Story[]) => void }>;

function ago(unix: number): string {
  const minutes = Math.max(0, Math.floor((Date.now() / 1000 - unix) / 60));
  return minutes < 60 ? `${minutes}m ago` : `${Math.floor(minutes / 60)}h ago`;
}

/**
 * A person's stories, full screen, oldest first, starting at the first one
 * you haven't seen. Each plays for six seconds; a story with a widget waits
 * for you instead. Arrow keys or the side buttons move, Space or the button
 * pauses, Esc closes. The owner sees who viewed each one and can delete it.
 */
export default function StoryViewer({ username, onClose }: Props) {
  const [stories, setStories] = useState<Story[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [viewers, setViewers] = useState<Viewer[] | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const story = stories?.[index];
  const holds = paused || viewers !== null || confirmDelete || Boolean(story?.widget);

  useEffect(() => {
    api.get(`/stories/user/${encodeURIComponent(username)}`)
      .then((res) => {
        const list: Story[] = res.data.stories;
        setStories(list);
        setIndex(Math.max(0, list.findIndex((s) => !s.seen)));
      })
      .catch((err) => setError(errorDetail(err, "Couldn't load the stories.")));
    closeRef.current?.focus();
  }, [username]);

  const close = useCallback(() => onClose(stories ?? []), [onClose, stories]);
  const go = useCallback((step: number) => {
    setViewers(null);
    setConfirmDelete(false);
    if (!stories) return;
    const next = index + step;
    if (next >= stories.length) close();
    else setIndex(Math.max(0, next));
  }, [stories, index, close]);

  // Mark it seen once it's on screen (not your own, and only once).
  useEffect(() => {
    if (!story || story.seen || story.is_mine || !localStorage.getItem("token")) return;
    api.post(`/stories/${story.id}/view`).catch(() => { /* counted next time */ });
    setStories((list) => list?.map((s) => (s.id === story.id ? { ...s, seen: true } : s)) ?? null);
  }, [story]);

  useEffect(() => {
    if (!story || holds) return;
    const timer = setTimeout(() => go(1), STORY_SHOW_MS);
    return () => clearTimeout(timer);
  }, [story, holds, go]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === " " && (e.target as HTMLElement)?.tagName !== "BUTTON") { e.preventDefault(); setPaused((p) => !p); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close, go]);

  const showViewers = async () => {
    if (!story) return;
    try {
      setViewers((await api.get(`/stories/${story.id}/viewers`)).data.viewers);
    } catch (err) {
      setError(errorDetail(err, "Couldn't load who saw it."));
    }
  };

  const remove = async () => {
    if (!story || !stories) return;
    try {
      await api.delete(`/stories/${story.id}`);
      const rest = stories.filter((s) => s.id !== story.id);
      setStories(rest);
      setConfirmDelete(false);
      if (rest.length === 0) onClose(rest);
      else setIndex(Math.min(index, rest.length - 1));
    } catch (err) {
      setError(errorDetail(err, "Couldn't delete it."));
    }
  };

  const sideButton: React.CSSProperties = { background: "rgba(255,255,255,.15)", color: "#fff", border: "none", borderRadius: 999, width: 40, height: 40, fontSize: 20, cursor: "pointer", flexShrink: 0 };
  const smallButton: React.CSSProperties = { background: "rgba(255,255,255,.9)", color: "#111", border: "none", borderRadius: 6, padding: "4px 10px", fontSize: 13, cursor: "pointer" };

  return (
    <div role="dialog" aria-modal="true" aria-label={`${username}'s stories`}
      style={{ position: "fixed", inset: 0, zIndex: 9_000, background: "rgba(5,5,15,.97)", display: "flex", alignItems: "center", justifyContent: "center", padding: 12 }}>
      <style>{`@keyframes story-fill { from { width: 0 } to { width: 100% } } @media (prefers-reduced-motion: reduce) { .story-fill { animation: none !important; width: 100% } }`}</style>
      <button type="button" aria-label="Previous story" onClick={() => go(-1)} disabled={index === 0} style={sideButton}>‹</button>
      <div style={{ width: "min(420px, 100%)", maxHeight: "100%", display: "flex", flexDirection: "column", gap: 8, margin: "0 10px" }}>
        <div style={{ display: "flex", gap: 4 }} aria-hidden="true">
          {(stories ?? []).map((s, i) => (
            <div key={s.id} style={{ flex: 1, height: 3, background: "rgba(255,255,255,.3)", borderRadius: 2, overflow: "hidden" }}>
              <div className={i === index ? "story-fill" : undefined}
                style={{ height: "100%", background: "#fff", width: i < index ? "100%" : 0,
                  ...(i === index ? { animation: `story-fill ${STORY_SHOW_MS}ms linear forwards`, animationPlayState: holds ? "paused" : "running" } : {}) }} />
            </div>
          ))}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#fff", fontSize: 14 }}>
          <div style={{ flex: 1, minWidth: 0, lineHeight: 1.25 }}>
            <strong className="keep-case" style={{ display: "block", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>@{username}</strong>
            {story && stories && (
              <span style={{ display: "block", fontSize: 12, color: "#d8d8e8", whiteSpace: "nowrap" }}>
                {ago(story.created_at)} · {index + 1} of {stories.length}
              </span>
            )}
          </div>
          {story && !story.widget && (
            <button type="button" onClick={() => setPaused((p) => !p)} style={smallButton}>{paused ? "Play" : "Pause"}</button>
          )}
          <button ref={closeRef} type="button" onClick={close} style={smallButton}>Close</button>
        </div>
        {error && <p role="alert" style={{ color: "#ffd0d0", margin: 0 }}>{error}</p>}
        {!stories && !error && <p style={{ color: "#fff" }}>Loading…</p>}
        {stories && stories.length === 0 && <p style={{ color: "#fff" }}>No stories right now.</p>}
        {story && (
          <article aria-label={`Story ${index + 1}`}
            style={{ background: story.background_color, color: "#fff", borderRadius: 14, padding: 16, minHeight: 300, overflowY: "auto", display: "flex", flexDirection: "column", gap: 12, justifyContent: "center" }}>
            {story.image_url && (
              <img src={story.image_url} alt={`${username}'s story picture`} style={{ width: "100%", maxHeight: 420, objectFit: "contain", borderRadius: 10 }} />
            )}
            {story.text && <p className="keep-case" style={{ margin: 0, fontSize: 22, fontWeight: 600, textAlign: "center", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{story.text}</p>}
            {story.widget && <div style={{ color: "#222" }}><WidgetEmbed widget={story.widget} /></div>}
          </article>
        )}
        {story?.is_mine && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
            <button type="button" onClick={() => (viewers ? setViewers(null) : void showViewers())} style={smallButton}>
              {viewers ? "Hide viewers" : "Who saw it"}
            </button>
            {confirmDelete ? (
              <>
                <button type="button" onClick={() => void remove()} style={{ ...smallButton, background: "#ffb3b3" }}>Yes, delete it</button>
                <button type="button" onClick={() => setConfirmDelete(false)} style={smallButton}>Keep it</button>
              </>
            ) : (
              <button type="button" onClick={() => setConfirmDelete(true)} style={smallButton}>Delete</button>
            )}
          </div>
        )}
        {viewers && (
          <section aria-label="Who saw it" style={{ background: "#fff", color: "#222", borderRadius: 8, padding: 10, maxHeight: 180, overflowY: "auto", fontSize: 14 }}>
            {viewers.length === 0 ? "Nobody yet." : (
              <ul style={{ margin: 0, paddingLeft: 18 }}>
                {viewers.map((v) => <li key={v.username}><span className="keep-case">@{v.username}</span> · {ago(v.viewed_at)}</li>)}
              </ul>
            )}
          </section>
        )}
        {story && !story.is_mine && (
          <div onClickCapture={() => setPaused(true)} style={{ color: "#fff" }}>
            <ReportButton endpoint={`/stories/${story.id}/report`} subject="story" onDark />
          </div>
        )}
      </div>
      <button type="button" aria-label="Next story" onClick={() => go(1)} style={sideButton}>›</button>
    </div>
  );
}
