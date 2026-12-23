"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from "react";
import { accuse, verdictLine, type CaseState } from "@/app/detective/caseStore";
import {
  DIALOGUE_CLOSE_EVENT,
  DIALOGUE_OPEN_EVENT,
  INTERACT_EVENT,
  MODE_OPEN_EVENT,
} from "../data/constants";
import type { AmblePost, EntityAnchor } from "../data/schema";
import {
  resolveInteraction,
  type InteractionResult,
  type PostContent,
} from "../systems/handlers";
import { entityName } from "../systems/places";
import {
  readerAccount,
  subscribeToReader,
  toAmblePost,
} from "../systems/feedSlots";
import { EngagementProvider } from "./EngagementBar";
import ReaderPost from "./ReaderPost";
import Panel from "./Panel";
import FavourRoom from "./FavourRoom";
import { useFavours, type Speech } from "./useFavours";
import styles from "./FavourRoom.module.css";

type Result = Exclude<InteractionResult, { kind: "error" }>;

type View =
  | { kind: "loading" }
  | { kind: "error" }
  | { kind: "speech"; speech: Speech }
  | { kind: "result"; result: Result };

type Position = {
  cursor: string | null;
  remaining: readonly AmblePost[];
  visited: ReadonlySet<string>;
};

function canAdvance(page: PostContent): boolean {
  return page.posts.length > 1 || page.nextCursor !== null;
}

export default function DialogueFrame() {
  return (
    <EngagementProvider>
      <Dialogue />
    </EngagementProvider>
  );
}

function Dialogue() {
  const [view, setView] = useState<View | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [encounter, setEncounter] = useState("");
  const [sequence, setSequence] = useState(0);

  const entity = useRef<EntityAnchor | null>(null);
  const positions = useRef(new Map<string, Position>());
  const account = useRef<string | null>(null);
  const requestId = useRef(0);
  const loading = useRef(false);
  const body = useRef<HTMLDivElement>(null);
  const speechId = useId();

  const close = useCallback(() => {
    requestId.current += 1;
    loading.current = false;
    entity.current = null;
    setView(null);
    setExpanded(false);
    window.dispatchEvent(new CustomEvent(DIALOGUE_CLOSE_EVENT));
  }, []);

  const enter = useCallback((mode: string) => {
    requestId.current += 1;
    loading.current = false;
    entity.current = null;
    setView(null);
    setExpanded(false);

    window.dispatchEvent(
      new CustomEvent(MODE_OPEN_EVENT, { detail: { mode } }),
    );
  }, []);

  const load = useCallback(async (target: EntityAnchor) => {
    const id = ++requestId.current;
    const owner = readerAccount();
    const binding = target.contentId ?? target.id;

    if (account.current !== owner) {
      positions.current.clear();
      account.current = owner;
    }

    const position = positions.current.get(binding);
    const cursor = position?.cursor ?? null;

    loading.current = true;
    setView({ kind: "loading" });

    try {
      const cached = Boolean(position?.remaining.length);

      const result: InteractionResult = position?.remaining.length
        ? {
            kind: "posts",
            posts: position.remaining,
            nextCursor: cursor,
          }
        : await resolveInteraction(target, cursor);

      if (requestId.current !== id) return;

      if (owner !== readerAccount()) {
        positions.current.clear();
        close();
        return;
      }

      if (result.kind === "error") {
        setView({ kind: "error" });
        return;
      }

      if (result.kind === "posts") {
        if (!result.posts.length) {
          setView({ kind: "error" });
          return;
        }

        const visited = new Set(position?.visited ?? []);

        if (!cached && cursor !== null) visited.add(cursor);

        if (
          !cached &&
          result.nextCursor !== null &&
          visited.has(result.nextCursor)
        ) {
          setView({ kind: "error" });
          return;
        }

        const remaining = result.posts.slice(1);

        if (!remaining.length && result.nextCursor === null) {
          positions.current.delete(binding);
        } else {
          positions.current.set(binding, {
            cursor: result.nextCursor,
            remaining,
            visited,
          });
        }
      } else if (result.kind === "empty") {
        positions.current.delete(binding);
      }

      setSequence((previous) => previous + 1);
      setView({ kind: "result", result });
    } catch {
      if (requestId.current !== id) return;

      if (owner !== readerAccount()) {
        positions.current.clear();
        close();
        return;
      }

      setView({ kind: "error" });
    } finally {
      if (requestId.current === id) loading.current = false;
    }
  }, [close]);

  const advance = useCallback(() => {
    if (loading.current || !entity.current) return;

    body.current?.focus({ preventScroll: true });
    void load(entity.current);
  }, [load]);

  const showSpeech = useCallback((speech: Speech) => {
    requestId.current++;
    loading.current = false;
    entity.current = null;
    setExpanded(false);
    setEncounter("mina");
    setView({ kind: "speech", speech });
    setSequence(n => n + 1);
    window.dispatchEvent(new CustomEvent(DIALOGUE_OPEN_EVENT));
  }, []);

  const chat = useCallback((target: EntityAnchor) => {
    entity.current = target;
    setEncounter(entityName(target));
    setExpanded(false);
    window.dispatchEvent(new CustomEvent(DIALOGUE_OPEN_EVENT));
    void load(target);
  }, [load]);

  const { offer, recall } = useFavours(showSpeech, close, chat);
  const offerRef = useRef(offer);
  useLayoutEffect(() => { offerRef.current = offer; });

  useEffect(() => {
    const onInteract = (event: Event) => {
      const target = (
        event as CustomEvent<{ entity?: EntityAnchor }>
      ).detail?.entity;

      if (!target) return;

      if (target.contentId === "wanderer" && offerRef.current(target)) return;

      chat(target);
    };

    const unsubscribe = subscribeToReader(() => {
      positions.current.clear();
      if (entity.current) close();
    });

    window.addEventListener(INTERACT_EVENT, onInteract);

    return () => {
      requestId.current += 1;
      unsubscribe();
      window.removeEventListener(INTERACT_EVENT, onInteract);
    };
  }, [chat, close]);

  useLayoutEffect(() => {
    if (!body.current) return;

    body.current.scrollTop = 0;
    body.current.focus({ preventScroll: true });
  }, [sequence]);

  const name = (state: CaseState, suspect: string) => {
    if (account.current !== readerAccount()) {
      close();
      return;
    }

    const next = accuse(state, suspect);

    setView((previous) => {
      if (
        previous?.kind !== "result" ||
        previous.result.kind !== "suspect"
      ) {
        return previous;
      }

      return {
        kind: "result",
        result: { ...previous.result, state: next },
      };
    });
  };

  if (!view) {
    return recall ? (
      <button type="button" className={styles.recall} onClick={recall}>
        ask mina
      </button>
    ) : null;
  }

  const speech = view.kind === "speech" ? view.speech : null;
  const result = view.kind === "result" ? view.result : null;
  const posts = result?.kind === "posts" ? result : null;
  const venue = result?.kind === "venue" ? result : null;
  const next = posts && canAdvance(posts);
  const expandable = Boolean(
    posts ||
    result?.kind === "suspect" ||
    (venue && venue.brief?.length),
  );

  function shortcut(event: KeyboardEvent<HTMLDialogElement>) {
    if (
      event.repeat ||
      event.ctrlKey ||
      event.metaKey ||
      event.altKey ||
      event.shiftKey
    ) {
      return;
    }

    // Only the reading area and dialog itself own reading shortcuts.
    if (event.target !== body.current && event.target !== event.currentTarget) {
      return;
    }

    if (event.key === " " && next) {
      event.preventDefault();
      advance();
      return;
    }

    if (speech) return;

    if (event.key === "Enter") {
      event.preventDefault();
      if (venue) enter(venue.mode.key);
      else close();
    }
  }

  return (
    <Panel
      title={speech ? "mina" : "Amble dialogue"}
      testId="amble-dialogue-frame"
      customHeader
      wide={Boolean(speech?.visit)}
      className={`amble-reader${expanded ? " is-expanded" : ""}${speech?.visit ? ` ${styles.visit}` : ""}`}
      onClose={close}
      onShortcut={shortcut}
    >
      <header className="amble-reader-top">
        <div>
          <span className="amble-reader-eyebrow">
            {expanded ? "Reading in Amble" : "Around town"}
          </span>

          <h2>{encounter}</h2>
        </div>

        <div className="amble-actions">
          {expandable && (
            <button
              type="button"
              data-testid="amble-dialogue-expand"
              aria-expanded={expanded}
              onClick={() => setExpanded((value) => !value)}
            >
              {expanded ? "Collapse" : "Expand"}
            </button>
          )}

          <button
            type="button"
            data-testid="amble-dialogue-close"
            style={speech ? { minWidth: 44, minHeight: 44 } : undefined}
            onClick={close}
          >
            {speech ? "close" : "Close"}
          </button>
        </div>
      </header>

      <div
        ref={body}
        className="amble-reader-scroll"
        tabIndex={0}
        data-initial-focus
        role="region"
        aria-label={speech ? "conversation with mina" : "Reading area"}
        aria-describedby={speech ? speechId : undefined}
        aria-busy={view.kind === "loading"}
        data-testid="amble-dialogue-scroll"
      >
        {speech && (
          <>
            <div className={styles.speech}>
              <strong>mina</strong>
              <p id={speechId} role="status" aria-live="polite" aria-atomic="true">
                {speech.emphasis ? <mark>{speech.text}</mark> : speech.text}
              </p>
              {speech.visit && <FavourRoom visit={speech.visit} pick={speech.pick} />}
              <div className={styles.choices}>
                {speech.choices.map(({ label, select }) => (
                  <button type="button" key={label} onClick={select}>
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {view.kind === "loading" && (
          <p role="status" data-testid="amble-dialogue-loading">
            Loading…
          </p>
        )}

        {view.kind === "error" && (
          <div
            role="alert"
            data-testid="amble-dialogue-error"
            className="amble-reader-error"
          >
            <strong>Lost the signal</strong>
            <p>Couldn&apos;t load this part of town.</p>
            <button type="button" onClick={advance}>Retry</button>
          </div>
        )}

        {result?.kind === "line" && (
          <>
            <h3 data-testid="amble-dialogue-speaker" className="keep-case">
              {result.line.speaker}
            </h3>

            <p data-testid="amble-dialogue-text" className="keep-case">{result.line.text}</p>
          </>
        )}

        {result?.kind === "empty" && (
          <>
            <h3 data-testid="amble-dialogue-speaker">
              {result.fallback.speaker}
            </h3>

            <p data-testid="amble-dialogue-empty">
              {result.fallback.text}
            </p>
          </>
        )}

        {posts && (
          <ReaderPost
            key={posts.posts[0].id}
            post={posts.posts[0]}
            expanded={expanded}
          />
        )}

        {venue && (
          <>
            <h3 data-testid="amble-dialogue-speaker">
              {venue.venue.speaker}
            </h3>

            <p data-testid="amble-dialogue-text">{venue.venue.line}</p>

            {venue.brief && (
              <ul
                className="amble-reader-brief"
                data-testid="amble-venue-brief"
              >
                {venue.brief.map((entry, index) =>
                  typeof entry === "string" ? (
                    <li key={`line-${index}`}>{entry}</li>
                  ) : (
                    <li key={`evidence-${entry.evidence.id}`}>
                      <strong>The evidence</strong>

                      <ReaderPost
                        post={toAmblePost(entry.evidence)}
                        expanded={expanded}
                        evidence
                      />
                    </li>
                  ),
                )}
              </ul>
            )}
          </>
        )}

        {result?.kind === "suspect" && (
          <Suspect result={result} expanded={expanded} onAccuse={name} />
        )}
      </div>

      {!speech && <footer className="amble-reader-bottom">
        <div
          className="amble-reader-hint"
          data-testid="amble-dialogue-hint"
        >
          {venue ? (
            <><span className="keep-case">Enter</span> to {venue.venue.action.toLowerCase()} · <span className="keep-case">Esc</span> to leave</>
          ) : (
            <>
              {next && <span>Space for next</span>}
              <span><span className="keep-case">Enter</span> / <span className="keep-case">Esc</span> to close</span>
            </>
          )}
        </div>

        {next && (
          <button
            type="button"
            data-testid="amble-dialogue-next"
            className="amble-primary"
            onClick={advance}
          >
            Next <span aria-hidden="true">→</span>
          </button>
        )}

        {venue && (
          <button
            type="button"
            data-testid="amble-venue-enter"
            className="amble-primary"
            onClick={() => enter(venue.mode.key)}
          >
            {venue.mode.emoji} {venue.venue.action}: {venue.mode.name}
          </button>
        )}
      </footer>}
    </Panel>
  );
}

function Suspect({
  result,
  expanded,
  onAccuse,
}: {
  result: Extract<Result, { kind: "suspect" }>;
  expanded: boolean;
  onAccuse: (state: CaseState, suspect: string) => void;
}) {
  const { suspect, state } = result;
  const statements = state.case.statements[suspect] ?? [];
  const done = state.solved || state.cleared.includes(suspect);

  return (
    <>
      <h3 data-testid="amble-dialogue-speaker">
        <span className="keep-case">@{suspect}</span>, a suspect in {state.case.title}
      </h3>

      <div data-testid="amble-suspect-statements">
        {!statements.length ? (
          <em>&ldquo;I&apos;ve got nothing to say.&rdquo;</em>
        ) : statements.map((post) => (
          <ReaderPost
            key={post.id}
            post={toAmblePost(post)}
            expanded={expanded}
            evidence
          />
        ))}
      </div>

      <p
        role="status"
        className="amble-reader-verdict"
        data-testid="amble-case-verdict"
      >
        {verdictLine(state)}
      </p>

      <button
        type="button"
        data-testid="amble-accuse"
        disabled={done}
        onClick={() => onAccuse(state, suspect)}
      >
        Accuse <span className="keep-case">@{suspect}</span>
      </button>
    </>
  );
}
