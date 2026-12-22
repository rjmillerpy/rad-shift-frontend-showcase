"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { isCloseRequest } from "@/lib/ambleEmbed";
import type { FeedModeInfo } from "@/lib/feedModes";
import {
  DIALOGUE_CLOSE_EVENT,
  DIALOGUE_OPEN_EVENT,
  MODE_OPEN_EVENT,
} from "../data/constants";
import { modeByKey } from "../systems/venues";
import { subscribeToReader } from "../systems/feedSlots";
import Panel from "./Panel";

const LOAD_TIMEOUT_MS = 15_000;

type Status = "loading" | "ready" | "error";

type Destination = {
  mode: FeedModeInfo;
  attempt: number;
};

export default function ModeOverlay() {
  const [destination, setDestination] = useState<Destination | null>(null);
  const [status, setStatus] = useState<Status>("loading");

  const frame = useRef<HTMLIFrameElement>(null);
  const attempt = useRef(0);
  const active = useRef(false);

  const close = useCallback(() => {
    if (!active.current) return;

    active.current = false;
    attempt.current += 1;
    setDestination(null);
    window.dispatchEvent(new CustomEvent(DIALOGUE_CLOSE_EVENT));
  }, []);

  const open = useCallback((mode: FeedModeInfo) => {
    const wasActive = active.current;
    active.current = true;
    const id = ++attempt.current;

    if (!wasActive) {
      window.dispatchEvent(new CustomEvent(DIALOGUE_OPEN_EVENT));
    }

    setStatus("loading");
    setDestination({ mode, attempt: id });
  }, []);

  useEffect(() => {
    const onOpen = (event: Event) => {
      const key = (
        event as CustomEvent<{ mode?: string }>
      ).detail?.mode;

      if (!key) return;

      const next = modeByKey(key);

      if (next && next.key !== "amble") open(next);
    };

    const unsubscribe = subscribeToReader(close);

    window.addEventListener(MODE_OPEN_EVENT, onOpen);

    return () => {
      unsubscribe();
      window.removeEventListener(MODE_OPEN_EVENT, onOpen);
    };
  }, [close, open]);

  useLayoutEffect(() => {
    const current = frame.current;
    if (!destination || !current || status === "error") return;

    const id = destination.attempt;

    // iframe error events do not bubble. Bind directly to this attempt.
    const fail = () => {
      if (attempt.current === id && frame.current === current) {
        setStatus("error");
      }
    };

    current.addEventListener("error", fail);

    return () => current.removeEventListener("error", fail);
  }, [destination, status]);

  useEffect(() => {
    if (!destination || status !== "loading") return;

    const id = destination.attempt;

    const timer = window.setTimeout(() => {
      if (attempt.current === id) {
        setStatus((previous) => previous === "loading" ? "error" : previous);
      }
    }, LOAD_TIMEOUT_MS);

    return () => window.clearTimeout(timer);
  }, [destination, status]);

  useEffect(() => {
    if (!destination) return;

    const onMessage = (event: MessageEvent) => {
      const source = frame.current?.contentWindow;

      if (
        attempt.current === destination.attempt &&
        source &&
        event.origin === window.location.origin &&
        event.source === source &&
        isCloseRequest(event, window.location.origin, source)
      ) {
        close();
      }
    };

    window.addEventListener("message", onMessage);

    return () => window.removeEventListener("message", onMessage);
  }, [destination, close]);

  if (!destination) return null;

  const { mode, attempt: id } = destination;

  return (
    <Panel
      title={`${mode.name}, inside Amble`}
      className="amble-venue"
      testId="amble-mode-overlay"
      customHeader
      onClose={close}
    >
      <header className="amble-venue-bar">
        <div className="amble-venue-title">
          <span aria-hidden="true">{mode.emoji}</span>

          <div>
            <span className="amble-reader-eyebrow">Amble / Venue</span>
            <h2>{mode.name}</h2>
          </div>
        </div>

        <div className="amble-actions">
          <a href={mode.path} target="_blank" rel="noopener noreferrer">
            Open as its own tab
          </a>

          <button
            type="button"
            data-initial-focus
            data-testid="amble-mode-close"
            aria-label="Close (Esc)"
            onClick={close}
          >
            Close (<span className="keep-case">Esc</span>)
          </button>
        </div>
      </header>

      <section
        className="amble-venue-content"
        aria-label={`${mode.name} feed`}
        aria-busy={status === "loading"}
      >
        {status === "loading" && (
          <div
            className="amble-venue-message"
            role="status"
            data-testid="amble-mode-loading"
          >
            <strong>Opening {mode.name}…</strong>
            <p>Your place in town is saved.</p>
          </div>
        )}

        {status === "error" ? (
          <div
            role="alert"
            className="amble-venue-message"
            data-testid="amble-mode-error"
          >
            <strong>Couldn’t open {mode.name}.</strong>
            <p>Try again or open the feed in its own tab.</p>

            <button
              type="button"
              className="amble-primary"
              onClick={() => open(mode)}
            >
              Retry
            </button>
          </div>
        ) : (
          <iframe
            key={id}
            ref={frame}
            src={mode.path}
            title={mode.name}
            data-testid="amble-mode-frame"
            tabIndex={status === "ready" ? 0 : -1}
            aria-hidden={status !== "ready"}
            style={{
              visibility: status === "ready" ? "visible" : "hidden",
              background: mode.color,
            }}
            onLoad={(event) => {
              if (
                attempt.current !== id ||
                event.currentTarget !== frame.current
              ) {
                return;
              }

              const current = event.currentTarget;

              try {
                const location = current.contentWindow?.location;

                if (
                  location &&
                  location.href !== "about:blank" &&
                  (
                    location.origin !== window.location.origin ||
                    location.pathname === "/login"
                  )
                ) {
                  setStatus("error");
                  return;
                }
              } catch {
                setStatus("error");
                return;
              }

              setStatus((previous) => previous === "error" ? previous : "ready");
            }}
          />
        )}
      </section>
    </Panel>
  );
}
