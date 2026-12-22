"use client";
import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import ModeShell, { type ModeTheme } from "@/components/feedMode/ModeShell";
import SafePost from "@/components/feedMode/SafePost";
import { BriefText } from "@/components/feedMode/BriefText";
import { useFeed, type FeedTab } from "@/hooks/useFeed";
import { usePostInteractions } from "@/hooks/usePostInteractions";
import { PAGE_SIZE } from "@/lib/constants";
import { FREQUENCY, STATION, needsMoreQueue, playsAudio, script } from "./broadcast";

const AMBER = "#ffb347";
const THEME: ModeTheme = {
  background: "#1a1410", text: "#f6e9d7", muted: "#b8a58c", border: "#4a3a2c",
  activeBackground: AMBER, activeText: "#1a1410",
};
const UP_NEXT = 3;
const CONTROL: React.CSSProperties = { width: 56, height: 56, borderRadius: "50%", border: `2px solid ${AMBER}`, background: "transparent", color: AMBER, fontSize: 20, cursor: "pointer" };

function canSpeak(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof SpeechSynthesisUtterance !== "undefined";
}

/** The feed as a radio station that reads posts aloud (product roadmap Phase 5). */
export default function RadioPage() {
  const [tab, setTab] = useState<FeedTab>("algo");
  const feed = useFeed(tab, PAGE_SIZE);
  const interactions = usePostInteractions(feed.setPosts);
  const { posts, hasMore, loadMore } = feed;
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speechAvailable, setSpeechAvailable] = useState(true);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => setSpeechAvailable(canSpeak()), []);

  const current = posts[Math.min(index, posts.length - 1)];
  const next = useCallback(() => setIndex((i) => Math.min(i + 1, Math.max(0, posts.length - 1))), [posts.length]);
  const back = () => setIndex((i) => Math.max(0, i - 1));
  const changeTab = (t: FeedTab) => { setTab(t); setIndex(0); setPlaying(false); };

  useEffect(() => {
    if (needsMoreQueue(index, posts.length, hasMore)) loadMore();
  }, [index, posts.length, hasMore, loadMore]);

  // The latest post object and queue end, read when speech finishes (a like
  // changes the object but must not restart the announcement).
  const currentRef = useRef(current);
  currentRef.current = current;
  const atEnd = index >= posts.length - 1 && !hasMore;
  const atEndRef = useRef(atEnd);
  atEndRef.current = atEnd;
  const currentId = current?.id;

  // On air: announce the current post, play its sound if it has one, then move on.
  useEffect(() => {
    const post = currentRef.current;
    if (!playing || !post || !canSpeak()) return;
    let cancelled = false;
    const advance = () => {
      if (cancelled) return;
      if (atEndRef.current) setPlaying(false);
      else next();
    };
    const utterance = new SpeechSynthesisUtterance(script(post));
    utterance.onend = () => {
      if (cancelled) return;
      if (playsAudio(post) && audioRef.current) {
        audioRef.current.onended = advance;
        void audioRef.current.play().catch(advance);
      } else {
        advance();
      }
    };
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
    return () => {
      cancelled = true;
      window.speechSynthesis.cancel();
      audioRef.current?.pause();
    };
  }, [playing, currentId, next]);

  const upNext = posts.slice(index + 1, index + 1 + UP_NEXT);
  return (
    <ModeShell title={<span>{STATION} <span style={{ color: AMBER }}>{FREQUENCY}</span></span>} theme={THEME} tab={tab} onTabChange={changeTab}
      feed={feed} settingsPath="/settings/algo" loadingText="Tuning in…" emptyText="Dead air: nothing to play." hideLoadMore maxWidth={720}>
      {!speechAvailable && (
        <p role="status" style={{ color: THEME.muted }}>This browser can&apos;t read aloud. Use the buttons to move through the posts.</p>
      )}
      {current && (
        <>
          <div style={{ display: "flex", justifyContent: "center", gap: 18, margin: "8px 0 20px" }}>
            <button type="button" aria-label="Previous post" onClick={back} style={CONTROL}>⏮</button>
            <button type="button" aria-label={playing ? "Stop" : "Play"} onClick={() => setPlaying((p) => !p)} disabled={!speechAvailable}
              style={{ ...CONTROL, background: playing ? AMBER : "transparent", color: playing ? "#1a1410" : AMBER, opacity: speechAvailable ? 1 : 0.4 }}>
              {playing ? "⏹" : "▶"}
            </button>
            <button type="button" aria-label="Next post" onClick={next} style={CONTROL}>⏭</button>
          </div>
          <section data-post-surface="dark" data-testid="now-playing" aria-label="Now playing" style={{ background: "#241c16", border: `1px solid ${THEME.border}`, borderRadius: 14, padding: 18 }}>
            <div style={{ fontSize: 12, letterSpacing: 2, color: AMBER, marginBottom: 6 }}>{playing ? "● ON AIR" : "NOW PLAYING"}</div>
            <SafePost post={current} index={index} interactions={interactions} variant="standard" coverBackground="#33281f">
              <p className="keep-case" style={{ margin: "0 0 8px", fontSize: 17, lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{current.text}</p>
              {current.audio_url && <audio ref={audioRef} src={current.audio_url} controls preload="none" style={{ width: "100%" }} />}
              <div className="rs-post-byline" style={{ fontSize: 13 }}>
                <Link className="keep-case" href={`/profile/${current.username}`} style={{ color: "inherit" }}>@{current.username}</Link>
              </div>
            </SafePost>
          </section>
          {upNext.length > 0 && (
            <section aria-label="Up next" style={{ marginTop: 20 }}>
              <h2 style={{ fontSize: 14, letterSpacing: 2, color: THEME.muted }}>UP NEXT</h2>
              <ol style={{ paddingLeft: 20, margin: 0 }}>
                {upNext.map((p) => (
                  <li key={p.id} style={{ marginBottom: 6 }}><span className="keep-case">@{p.username}</span>: <BriefText post={p} text={p.text} limit={80} /></li>
                ))}
              </ol>
            </section>
          )}
        </>
      )}
    </ModeShell>
  );
}
