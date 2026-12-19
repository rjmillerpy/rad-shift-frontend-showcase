"use client";
import AiLabelBadge from "@/components/AiLabelBadge";
import CommunityNote from "@/components/CommunityNote";
import WarningCover from "@/components/feedMode/WarningCover";
import { useCallback, useEffect, useRef, useState, useLayoutEffect } from "react";
import {
  DIALOGUE_CLOSE_EVENT,
  DIALOGUE_OPEN_EVENT,
  INTERACT_EVENT,
  MODE_OPEN_EVENT,
} from "../data/constants";
import {
  resolveInteraction,
  type InteractionResult,
} from "../systems/handlers";
import type { AmblePost, EntityAnchor } from "../data/schema";
import EngagementBar from "./EngagementBar";
import { accuse, verdictLine, type CaseState } from "@/app/detective/caseStore";
import { statementText } from "../systems/detective";

type Actions = {
  enter: (mode: string) => void;
  accuse: (state: CaseState, suspect: string) => void;
};

const FRAME_BG = "rgba(20, 20, 22, 0.94)";
const FRAME_BORDER = "rgba(255, 255, 255, 0.35)";
const SPEAKER_COLOR = "#f9c74f";
const BODY_COLOR = "#f4efe4";
const HINT_COLOR = "rgba(244, 239, 228, 0.55)";
const META_COLOR = "rgba(244, 239, 228, 0.7)";
const ADVANCE_ACCENT = "#7bc678";

const frameStyle: React.CSSProperties = {
  position: "absolute",
  left: 24,
  right: 24,
  bottom: 24,
  minHeight: 90,
  padding: "16px 20px",
  background: FRAME_BG,
  border: `2px solid ${FRAME_BORDER}`,
  borderRadius: 8,
  color: BODY_COLOR,
  fontFamily: "system-ui, sans-serif",
  fontSize: 14,
  lineHeight: 1.5,
  zIndex: 20,
  boxShadow: "0 4px 20px rgba(0, 0, 0, 0.4)",
};

type ViewState =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "result"; result: InteractionResult; cursor: string | null };

/**
 * JRPG-style dialogue frame (MOVE-04). Shown at the bottom of the canvas.
 * Async path (CONTENT-01..06):
 *   - INTERACT_EVENT arrives with the target entity
 *   - fires DIALOGUE_OPEN_EVENT so the scene freezes the avatar
 *   - fetches content via `resolveInteraction` (sync handler → line,
 *     otherwise INT-01 → posts or empty state)
 *   - renders loading → post / line / empty-state
 *   - Enter/Escape closes; if the response has `next_cursor`, Space
 *     advances to the next post (CONTENT-04 freshness on re-interaction).
 *
 * Cursors are tracked per-entity for the lifetime of the tab. Persistence
 * across sessions lands in Phase 1.4d (server-side cursor table).
 */
export default function DialogueFrame() {
  const [view, setView] = useState<ViewState | null>(null);
  const currentEntity = useRef<EntityAnchor | null>(null);
  const cursorByEntity = useRef<Map<string, string | null>>(new Map());

  const close = useCallback(() => {
    setView(null);
    currentEntity.current = null;
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(DIALOGUE_CLOSE_EVENT));
    }
  }, []);

  /** Step into a venue's mode: the overlay takes over, and keeps the avatar still until it closes. */
  const enter = useCallback((mode: string) => {
    setView(null);
    currentEntity.current = null;
    window.dispatchEvent(new CustomEvent(MODE_OPEN_EVENT, { detail: { mode } }));
  }, []);

  /** Name a suspect in today's case; the town and the Detective tab share the outcome. */
  const name = useCallback((state: CaseState, suspect: string) => {
    const next = accuse(state, suspect);
    setView((v) => (v?.kind === "result" && v.result.kind === "suspect" ? { ...v, result: { ...v.result, state: next } } : v));
  }, []);

  const load = useCallback(async (entity: EntityAnchor, cursor: string | null) => {
    setView({ kind: "loading" });
    try {
      const result = await resolveInteraction(entity, cursor);
      // If a new interact fired while we were loading, the ref will differ —
      // drop this response on the floor to avoid stomping the newer one.
      if (currentEntity.current?.id !== entity.id) return;
      const nextCursor =
        result.kind === "posts" ? result.nextCursor : cursor;
      cursorByEntity.current.set(entity.id, nextCursor);
      setView({ kind: "result", result, cursor });
    } catch {
      if (currentEntity.current?.id !== entity.id) return;
      setView({ kind: "error" });
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onInteract = (event: Event) => {
      const detail = (event as CustomEvent<{ entity?: EntityAnchor }>).detail;
      if (!detail?.entity) return;
      currentEntity.current = detail.entity;
      const cursor = cursorByEntity.current.get(detail.entity.id) ?? null;
      window.dispatchEvent(new CustomEvent(DIALOGUE_OPEN_EVENT));
      void load(detail.entity, cursor);
    };
    window.addEventListener(INTERACT_EVENT, onInteract);
    return () => window.removeEventListener(INTERACT_EVENT, onInteract);
  }, [load]);

  // A layout effect, so the keys work from the moment the prompt ("Enter to
  // listen") is on screen: with a plain effect an Enter pressed right after
  // it appears could arrive before anything listened for it.
  useLayoutEffect(() => {
    if (!view || typeof window === "undefined") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" && view.kind === "result" && view.result.kind === "venue") {
        e.preventDefault();
        enter(view.result.mode.key);
        return;
      }
      if (e.key === "Enter" || e.key === "Escape") {
        e.preventDefault();
        close();
        return;
      }
      // Space advances to the next post if the current result has one.
      if (e.key === " " && view.kind === "result" && view.result.kind === "posts") {
        const entity = currentEntity.current;
        if (!entity) return;
        const nextCursor = view.result.nextCursor;
        if (nextCursor === null) return;
        e.preventDefault();
        void load(entity, nextCursor);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [view, close, load, enter]);

  if (!view) return null;

  return (
    <div data-testid="amble-dialogue-frame" style={frameStyle}>
      {renderBody(view, { enter, accuse: name })}
      <div data-testid="amble-dialogue-hint" style={hintStyle}>
        {renderHint(view)}
      </div>
    </div>
  );
}

const hintStyle: React.CSSProperties = {
  color: HINT_COLOR,
  fontSize: 11,
  marginTop: 12,
  textAlign: "right",
};

function renderBody(view: ViewState, { enter, accuse: name }: Actions) {
  if (view.kind === "loading") {
    return (
      <div data-testid="amble-dialogue-loading" style={{ opacity: 0.7 }}>
        Loading…
      </div>
    );
  }
  if (view.kind === "error") {
    return (
      <div data-testid="amble-dialogue-error">
        <div style={{ color: SPEAKER_COLOR, fontWeight: 600, marginBottom: 6 }}>
          Hmm
        </div>
        Something went wrong. Try again in a moment.
      </div>
    );
  }
  const { result } = view;
  if (result.kind === "line") {
    return (
      <>
        <div
          data-testid="amble-dialogue-speaker"
          style={{ color: SPEAKER_COLOR, fontWeight: 600, marginBottom: 6 }}
        >
          {result.line.speaker}
        </div>
        <div data-testid="amble-dialogue-text">{result.line.text}</div>
      </>
    );
  }
  if (result.kind === "venue") {
    return (
      <>
        <div
          data-testid="amble-dialogue-speaker"
          style={{ color: SPEAKER_COLOR, fontWeight: 600, marginBottom: 6 }}
        >
          {result.venue.speaker}
        </div>
        <div data-testid="amble-dialogue-text">{result.venue.line}</div>
        {result.brief && (
          <ul data-testid="amble-venue-brief" style={{ margin: "8px 0 0", paddingLeft: 18 }}>
            {result.brief.map((line) => <li key={line}>{line}</li>)}
          </ul>
        )}
        <button
          type="button"
          data-testid="amble-venue-enter"
          onClick={() => enter(result.mode.key)}
          style={{ marginTop: 10, padding: "6px 14px", background: ADVANCE_ACCENT, color: "#14210f", border: 0, borderRadius: 6, fontWeight: 600, cursor: "pointer", fontFamily: "inherit" }}
        >
          {result.mode.emoji} {result.venue.action}: {result.mode.name}
        </button>
      </>
    );
  }
  if (result.kind === "suspect") {
    const { state, suspect } = result;
    const statements = state.case.statements[suspect] ?? [];
    const done = state.solved || state.cleared.includes(suspect);
    return (
      <>
        <div data-testid="amble-dialogue-speaker" style={{ color: SPEAKER_COLOR, fontWeight: 600, marginBottom: 6 }}>
          @{suspect}, a suspect in {state.case.title}
        </div>
        <div data-testid="amble-suspect-statements">
          {statements.length === 0
            ? <em>&ldquo;I&apos;ve got nothing to say.&rdquo;</em>
            : statements.map((p) => <div key={p.id} style={{ marginBottom: 4 }}>&ldquo;{statementText(p)}&rdquo;</div>)}
        </div>
        <div role="status" data-testid="amble-case-verdict" style={{ marginTop: 8, color: META_COLOR }}>{verdictLine(state)}</div>
        <button
          type="button"
          data-testid="amble-accuse"
          disabled={done}
          onClick={() => name(state, suspect)}
          style={{ marginTop: 8, padding: "6px 14px", background: done ? "#555" : "#c0392b", color: "#fff", border: 0, borderRadius: 6, fontWeight: 600, cursor: done ? "default" : "pointer", fontFamily: "inherit" }}
        >
          Accuse @{suspect}
        </button>
      </>
    );
  }
  if (result.kind === "empty") {
    return (
      <>
        <div
          data-testid="amble-dialogue-speaker"
          style={{ color: SPEAKER_COLOR, fontWeight: 600, marginBottom: 6 }}
        >
          {result.fallback.speaker}
        </div>
        <div data-testid="amble-dialogue-empty">{result.fallback.text}</div>
      </>
    );
  }
  // result.kind === "posts"
  const post = result.posts[0];
  if (!post) {
    return <div>Nothing to see.</div>;
  }
  return <PostBody post={post} />;
}

function PostBody({ post }: { post: AmblePost }) {
  return (
    <>
      <div
        data-testid="amble-dialogue-speaker"
        style={{ color: SPEAKER_COLOR, fontWeight: 600, marginBottom: 4 }}
      >
        @{post.author}
      </div>
      <AiLabelBadge label={post.ai_label} />
      <WarningCover post={post} background="rgba(255,255,255,0.08)">
        <div data-testid="amble-dialogue-post-text">{post.text}</div>
        {post.community_note && (
          <CommunityNote postId={post.id} note={post.community_note} canAddNote={false} />
        )}
      </WarningCover>
      <div
        data-testid="amble-dialogue-post-timestamp"
        style={{ color: META_COLOR, fontSize: 11, marginTop: 8 }}
      >
        {formatTimestamp(post.unix_timestamp)}
      </div>
      <EngagementBar post={post} />
    </>
  );
}

function formatTimestamp(unixSeconds: number): string {
  const date = new Date(unixSeconds * 1000);
  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function renderHint(view: ViewState): React.ReactNode {
  if (view.kind === "result" && view.result.kind === "venue") {
    return `Enter to ${view.result.venue.action.toLowerCase()} · Esc to leave`;
  }
  if (view.kind !== "result" || view.result.kind !== "posts") {
    return "Enter / Esc to close";
  }
  const canAdvance = view.result.nextCursor !== null;
  return (
    <>
      {canAdvance && (
        <span style={{ color: ADVANCE_ACCENT, marginRight: 12 }}>
          Space for next
        </span>
      )}
      Enter / Esc to close
    </>
  );
}
