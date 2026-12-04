"use client";
import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import ModeShell, { type ModeTheme } from "@/components/feedMode/ModeShell";
import SafePost from "@/components/feedMode/SafePost";
import { AI_TAG, isAiLabelled } from "@/components/feedMode/postSafety";
import { localDay } from "@/components/feedMode/seeded";
import { useFeed, type FeedTab } from "@/hooks/useFeed";
import { usePostInteractions } from "@/hooks/usePostInteractions";
import { CASE_FEED_SIZE } from "./caseFile";
import { accuse, todaysCase, verdictLine, type CaseState } from "./caseStore";

const PAPER = "#efe6cf";
const INK = "#2a2418";
const THEME: ModeTheme = {
  background: "#1d1a16", text: "#e8e0cc", muted: "#a89f88", border: "#4a4236",
  activeBackground: "#e8e0cc", activeText: "#1d1a16", font: "'Courier New', monospace",
};
const FILE: React.CSSProperties = { background: PAPER, color: INK, borderRadius: 4, padding: 16, boxShadow: "2px 3px 0 rgba(0,0,0,0.4)" };

/** The feed as a daily whodunit: name who wrote the post (product roadmap Phase 5). */
export default function DetectivePage() {
  const [tab, setTab] = useState<FeedTab>("algo");
  const feed = useFeed(tab, CASE_FEED_SIZE);
  const interactions = usePostInteractions(feed.setPosts);
  const today = useMemo(() => localDay(new Date()), []);
  // undefined until the feed has been read; null when there is no case to draw.
  const [state, setState] = useState<CaseState | null | undefined>(undefined);
  // Today's case is the one already drawn on this device (maybe in Amble's town), else one from this feed.
  useEffect(() => {
    if (feed.posts.length > 0) setState(todaysCase(feed.posts, today));
  }, [feed.posts, today]);
  const theCase = state?.case ?? null;
  const solved = state?.solved ?? false;
  const cleared = useMemo(() => new Set(state?.cleared ?? []), [state]);
  const name = (suspect: string) => { if (state) setState(accuse(state, suspect)); };

  return (
    <ModeShell title="Detective" theme={THEME} tab={tab} onTabChange={setTab} feed={feed} settingsPath="/settings/algo"
      loadingText="Dusting for prints…" emptyText="No cases open." hideLoadMore maxWidth={980}
      subtitle={<div style={{ fontSize: 13, color: THEME.muted, marginTop: 6 }}>Someone posted this. Read the statements and name them.</div>}>
      {state === undefined ? null : !theCase ? (
        <p data-testid="no-case" style={{ ...FILE, textAlign: "center" }}>Too quiet for a case today: it takes three people posting. Check back later.</p>
      ) : (
        <div data-testid="case-file" style={{ display: "grid", gap: 18 }}>
          <section aria-label="The evidence" style={FILE}>
            <div style={{ fontSize: 12, letterSpacing: 2 }}>CASE NO. {theCase.number}</div>
            <h2 style={{ margin: "4px 0 12px", fontSize: 22 }}>{theCase.title}</h2>
            <SafePost post={theCase.mystery} index={0} interactions={interactions} hideActions={!solved} coverBackground="#e3d8bc">
              <p data-testid="evidence" style={{ margin: 0, padding: 12, background: "#fffaf0", border: `1px dashed ${INK}`, lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{theCase.mystery.text}</p>
            </SafePost>
            <p role="status" style={{ margin: "12px 0 0", fontWeight: "bold" }}>
              {solved
                ? <>Case closed: it was <Link href={`/profile/${theCase.culprit}`} style={{ color: "#7a2a1a" }}>@{theCase.culprit}</Link>.</>
                : verdictLine(state!)}
            </p>
          </section>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 14 }}>
            {theCase.suspects.map((suspect) => (
              <section key={suspect} data-testid={`suspect-${suspect}`} aria-label={`Suspect @${suspect}`} style={{ ...FILE, opacity: cleared.has(suspect) ? 0.5 : 1 }}>
                <h3 style={{ margin: "0 0 8px", fontSize: 18 }}>@{suspect}</h3>
                <div style={{ fontSize: 12, marginBottom: 6 }}>Statements on file:</div>
                {theCase.statements[suspect].length === 0
                  ? <p style={{ fontStyle: "italic", margin: "0 0 10px" }}>Refused to comment.</p>
                  : theCase.statements[suspect].map((p) => <blockquote key={p.id} style={{ margin: "0 0 8px", paddingLeft: 10, borderLeft: `3px solid ${INK}`, whiteSpace: "pre-wrap" }}>{isAiLabelled(p) ? `[${AI_TAG}] ` : ""}{p.text}</blockquote>)}
                <button type="button" onClick={() => name(suspect)} disabled={solved || cleared.has(suspect)}
                  style={{ marginTop: 6, padding: "6px 14px", background: INK, color: PAPER, border: 0, borderRadius: 4, cursor: "pointer", fontFamily: "inherit" }}>
                  Accuse @{suspect}
                </button>
              </section>
            ))}
          </div>
        </div>
      )}
    </ModeShell>
  );
}
