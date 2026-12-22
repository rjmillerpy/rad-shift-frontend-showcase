"use client";
import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  DIALOGUE_CLOSE_EVENT,
  DIALOGUE_OPEN_EVENT,
  INTERACT_HINT_EVENT,
  INTERACT_HINT_LABEL,
} from "../data/constants";
import {
  initialLocation,
  locationName,
  nextWaypoint,
  POST_PROMPT_SUFFIX,
  type DirectoryEntry,
  type PlayerLocation,
} from "../systems/places";
import { activatePrompt, isPromptKey } from "./interactionInput";
import Welcome from "./Welcome";
import styles from "./InteractionPrompt.module.css";

const EMPTY_HINT_MS = 3000;
const EMPTY_HINT = "Nothing to look at here. Walk up to a person or a sign.";

export { INTERACTION_HINT_STORAGE_KEY } from "./Welcome";

type Props = {
  onEditAvatar: () => void;
  onMap?: () => void;
  onControls?: () => void;
  location?: PlayerLocation;
  destination?: DirectoryEntry | null;
  onClearRoute?: () => void;
  panelOpen?: boolean;
  touchOnly?: boolean;
};

export default function HUD({
  onEditAvatar,
  onMap,
  onControls,
  location = initialLocation(),
  destination,
  onClearRoute,
  panelOpen = false,
  touchOnly = false,
}: Props) {
  const [hint, setHint] = useState<string | null>(null);
  const [dialogueOpen, setDialogueOpen] = useState(false);
  const [emptyAttempt, setEmptyAttempt] = useState(0);
  const attemptId = useRef(0);

  useEffect(() => {
    const onHint = (event: Event) => {
      const detail = (event as CustomEvent<{
        entityId: string | null;
        label?: string | null;
      }>).detail;

      const next = detail?.entityId
        ? detail.label?.trim() || INTERACT_HINT_LABEL
        : null;

      setHint(next);
      if (next) setEmptyAttempt(0);
    };

    const onOpen = () => {
      setDialogueOpen(true);
      setEmptyAttempt(0);
    };

    const onClose = () => setDialogueOpen(false);

    window.addEventListener(INTERACT_HINT_EVENT, onHint);
    window.addEventListener(DIALOGUE_OPEN_EVENT, onOpen);
    window.addEventListener(DIALOGUE_CLOSE_EVENT, onClose);

    return () => {
      window.removeEventListener(INTERACT_HINT_EVENT, onHint);
      window.removeEventListener(DIALOGUE_OPEN_EVENT, onOpen);
      window.removeEventListener(DIALOGUE_CLOSE_EVENT, onClose);
    };
  }, []);

  useEffect(() => {
    if (panelOpen || dialogueOpen || hint) {
      setEmptyAttempt(0);
      return;
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (
        isPromptKey(event) ||
        event.repeat ||
        event.isComposing ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        (event.code !== "KeyE" && event.key.toLowerCase() !== "e")
      ) {
        return;
      }

      const target = event.target;

      if (
        target instanceof HTMLElement &&
        (
          target.isContentEditable ||
          target.closest(
            'input, textarea, select, button, a, [role="dialog"], [contenteditable="true"]',
          )
        )
      ) {
        return;
      }

      if (document.querySelector('[aria-modal="true"]')) return;

      attemptId.current += 1;
      setEmptyAttempt(attemptId.current);
    };

    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [hint, panelOpen, dialogueOpen]);

  useEffect(() => {
    if (!emptyAttempt) return;

    const timeout = window.setTimeout(() => {
      setEmptyAttempt(0);
    }, EMPTY_HINT_MS);

    return () => window.clearTimeout(timeout);
  }, [emptyAttempt]);

  const waypoint = destination ? nextWaypoint(location, destination) : null;
  const canShowPrompt = !dialogueOpen && !panelOpen;

  const hasPostCue = Boolean(hint?.endsWith(POST_PROMPT_SUFFIX));
  const originalHint = hasPostCue
    ? hint?.slice(0, -POST_PROMPT_SUFFIX.length)
    : hint;

  const touchLabel = originalHint === INTERACT_HINT_LABEL
    ? "Interact"
    : originalHint?.replace(/^E\s*·\s*/i, "");

  return (
    <>
      <header className="amble-header" data-testid="amble-hud">
        <div className="amble-brand">
          <Link href="/" className="amble-back">← Back to RadShift</Link>
          <h1>Amble</h1>
          <div className="amble-location" data-testid="amble-location">
            <span aria-hidden="true">◆</span> {locationName(location)}
          </div>
        </div>

        <nav className="amble-actions" aria-label="Amble">
          <button
            type="button"
            className="amble-primary"
            data-testid="amble-map-button"
            onClick={onMap}
            disabled={dialogueOpen}
          >
            Map
          </button>
          <button
            type="button"
            onClick={onControls}
            disabled={dialogueOpen}
          >
            Controls
          </button>
          <button
            type="button"
            data-testid="amble-hud-edit-avatar"
            onClick={onEditAvatar}
            disabled={dialogueOpen}
          >
            Avatar
          </button>
        </nav>
      </header>

      <Welcome
        presentation="hud"
        touchOnly={touchOnly}
        hidden={!canShowPrompt}
      />

      {destination && (
        <div className="amble-route" data-testid="amble-route">
          <div>
            <strong>{destination.mode.name}</strong>
            {waypoint && (
              <span> · {waypoint.final ? destination.venue.speaker : waypoint.label}</span>
            )}
          </div>
          <button type="button" onClick={onClearRoute} disabled={dialogueOpen}>
            Clear route
          </button>
        </div>
      )}

      <div
        className={`amble-prompt-slot ${styles.promptSlot}`}
        aria-live="polite"
        aria-atomic="true"
      >
        {canShowPrompt && hint && (
          touchOnly ? (
            <button
              type="button"
              data-testid="amble-interact-hint"
              className={`amble-prompt ${styles.touchPrompt} ${styles.proximityPrompt}`}
              aria-label={touchLabel ?? undefined}
              aria-describedby={hasPostCue ? "amble-post-prompt-cue" : undefined}
              onClick={activatePrompt}
            >
              <span>{touchLabel}</span>
              {hasPostCue && (
                <span
                  id="amble-post-prompt-cue"
                  className={styles.postCue}
                >
                  posts
                </span>
              )}
            </button>
          ) : (
            <div
              data-testid="amble-interact-hint"
              className={`amble-prompt ${styles.proximityPrompt}`}
            >
              <span>{originalHint}</span>
              {hasPostCue && (
                <span className={styles.postCue}>
                  {POST_PROMPT_SUFFIX}
                </span>
              )}
            </div>
          )
        )}

        {canShowPrompt && !hint && emptyAttempt > 0 && (
          <div
            key={emptyAttempt}
            data-testid="amble-empty-interaction"
            className={`amble-prompt ${styles.emptyPrompt}`}
          >
            {EMPTY_HINT}
          </div>
        )}
      </div>
    </>
  );
}
