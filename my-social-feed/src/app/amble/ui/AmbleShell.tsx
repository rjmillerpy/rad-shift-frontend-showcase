"use client";

import React, {
  useCallback,
  useEffect,
  useState,
} from "react";
import { resetReaderFeed, subscribeToReader } from "../systems/feedSlots";
import AmbleGameView from "./AmbleGameView";
import DialogueFrame from "./DialogueFrame";
import HUD from "./HUD";
import ModeOverlay from "./ModeOverlay";
import CharacterCreator from "../character/CharacterCreator";
import AvatarPreview from "../character/AvatarPreview";
import { DEFAULT_HALF } from "../character/constants";
import { useAvatar } from "../hooks/useAvatar";
import type { Avatar } from "../data/schema";
import {
  LOCATION_EVENT,
  initialLocation,
  type DirectoryEntry,
  type PlayerLocation,
} from "../systems/places";
import Panel from "./Panel";
import Welcome from "./Welcome";
import TownDirectory from "./TownDirectory";
import { useTouchOnly } from "./interactionInput";

const DEFAULT_AVATAR: Avatar = {
  left: DEFAULT_HALF,
  right: DEFAULT_HALF,
};

type ActivePanel = "avatar" | "map" | "controls" | null;

function focusGame() {
  window.requestAnimationFrame(() => {
    if (document.querySelector("dialog[open]")) return;

    document.querySelector<HTMLCanvasElement>(
      '[data-testid="amble-canvas-host"] canvas',
    )?.focus({ preventScroll: true });
  });
}

export default function AmbleShell() {
  const [visit, setVisit] = useState(0);

  useEffect(() => {
    const unsubscribe = subscribeToReader(() => {
      setVisit((previous) => previous + 1);
    });

    return () => {
      unsubscribe();
      resetReaderFeed();
    };
  }, []);

  return <Visit key={visit} />;
}

function Visit() {
  const { status, avatar, error, saving, saveAvatar, refresh } = useAvatar();
  const [panel, setPanel] = useState<ActivePanel>(null);
  const [attempted, setAttempted] = useState(false);
  const [location, setLocation] = useState<PlayerLocation>(() => initialLocation());
  const [destination, setDestination] = useState<DirectoryEntry | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const touchOnly = useTouchOnly();

  useEffect(() => {
    if (typeof window.matchMedia !== "function") return;

    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(preference.matches);

    update();
    preference.addEventListener?.("change", update);

    return () => preference.removeEventListener?.("change", update);
  }, []);

  useEffect(() => {
    const update = (event: Event) => {
      const next = (event as CustomEvent<PlayerLocation>).detail;

      if (next?.mapId && next.position && next.outside) {
        setLocation(next);
      }
    };

    window.addEventListener(LOCATION_EVENT, update);

    return () => window.removeEventListener(LOCATION_EVENT, update);
  }, []);

  const openEditor = useCallback(() => {
    setAttempted(false);
    setPanel("avatar");
  }, []);

  const closePanel = useCallback(() => {
    setPanel(null);
  }, []);

  const handleSave = useCallback(async (next: Avatar) => {
    setAttempted(true);

    await saveAvatar(next, () => {
      setPanel(null);
      if (!avatar) focusGame();
    });
  }, [avatar, saveAvatar]);

  if (status === "loading") {
    return (
      <StatusScreen
        testid="amble-shell-loading"
        text="Loading your character…"
      />
    );
  }

  if (status === "error") {
    return (
      <StatusScreen
        testid="amble-shell-error"
        text={error ?? "Couldn’t load your character."}
        retry={refresh}
      />
    );
  }

  const editor = panel === "avatar" ? (
    <Panel
      title="Customize avatar"
      onClose={closePanel}
      locked={saving}
      wide
    >
      <CharacterCreator
        initial={avatar ?? DEFAULT_AVATAR}
        saving={saving}
        saveError={attempted ? error : null}
        onSave={handleSave}
        onCancel={closePanel}
      />
    </Panel>
  ) : null;

  if (status === "missing" || !avatar) {
    return (
      <div className="amble-surface amble-entry" data-testid="amble-first-visit">
        <div className="amble-entry-brand keep-case">RADSHIFT</div>
        <h1>Amble</h1>
        <p>Take a walk through town and discover your feeds.</p>
        <AvatarPreview avatar={DEFAULT_AVATAR} scale={0.85} />

        <div className="amble-actions">
          <button
            type="button"
            className="amble-primary"
            data-testid="amble-enter-town"
            disabled={saving}
            onClick={() => void handleSave(DEFAULT_AVATAR)}
          >
            {saving && !panel ? "Entering…" : "Enter town"}
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={openEditor}
          >
            Customize avatar
          </button>
        </div>

        <p className="amble-muted">You can change your avatar anytime.</p>

        {attempted && error && !panel && <p role="alert">{error}</p>}
        {editor}
      </div>
    );
  }

  return (
    <main
      data-testid="amble-shell-world"
      className="amble-surface amble-world"
      data-reduced-motion={String(reducedMotion)}
    >
      <HUD
        location={location}
        onEditAvatar={openEditor}
        onMap={() => setPanel("map")}
        onControls={() => setPanel("controls")}
        panelOpen={panel !== null}
        touchOnly={touchOnly}
        destination={destination}
        onClearRoute={() => {
          setDestination(null);
          focusGame();
        }}
      />

      {touchOnly && (
        <section
          className="amble-mobile-entry"
          aria-label="Explore without walking"
          style={{ display: "grid" }}
        >
          <button
            type="button"
            className="amble-primary"
            style={{ minWidth: 44, minHeight: 44 }}
            onClick={() => setPanel("map")}
          >
            Browse the town directory
          </button>

          <p>
            Open any feed from the directory, or tap the prompt below the
            map to explore what’s nearby.
          </p>
        </section>
      )}

      <div className="amble-playfield">
        <AmbleGameView
          avatar={avatar}
          paused={panel !== null}
          destination={destination?.venue.entityId ?? null}
        />

        <DialogueFrame />
      </div>

      {!touchOnly && <Welcome />}

      {!touchOnly && (
        <footer className="amble-footer">
          <span>Arrow keys / <span className="keep-case">WASD</span> to walk</span>
          <span><span className="keep-case">Shift</span> to dash outdoors</span>
          <span><span className="keep-case">E</span> to discover</span>
        </footer>
      )}

      <ModeOverlay />

      {editor}

      {panel === "map" && (
        <Panel title="Town map and directory" onClose={closePanel} wide>
          <TownDirectory
            location={location}
            destination={destination?.venue.entityId}
            onRoute={(entry) => {
              setDestination(entry);
              setPanel(null);
              focusGame();
            }}
            onOpenFeed={closePanel}
          />
        </Panel>
      )}

      {panel === "controls" && (
        <Panel title="Controls" onClose={closePanel}>
          <h2>Controls</h2>

          {touchOnly ? (
            <dl className="amble-controls">
              <dt>Map</dt>
              <dd>Browse the town directory and open any feed.</dd>

              <dt>Nearby places and people</dt>
              <dd>Tap the prompt below the map to interact.</dd>

              <dt>Reading</dt>
              <dd>Expand a post, scroll to read it, or choose Next.</dd>
            </dl>
          ) : (
            <dl className="amble-controls">
              <dt>Arrow keys or <span className="keep-case">WASD</span></dt>
              <dd>Walk and face a person or place.</dd>

              <dt><span className="keep-case">Shift</span> while moving</dt>
              <dd>Dash a short distance outdoors.</dd>

              <dt className="keep-case">E</dt>
              <dd>Use the highlighted target. Stand on stairs or an exit to use them.</dd>

              <dt className="keep-case">Space</dt>
              <dd>Read the next post when the reading area has focus.</dd>

              <dt className="keep-case">Enter</dt>
              <dd>Open a venue or close dialogue from the reading area.</dd>

              <dt><span className="keep-case">Enter</span> or <span className="keep-case">Space</span> on a button</dt>
              <dd>Activate that button.</dd>

              <dt className="keep-case">Escape</dt>
              <dd>Close the current menu, panel or feed.</dd>

              <dt className="keep-case">Tab</dt>
              <dd>Move between controls. Select the town canvas to resume walking.</dd>

              <dt>Map</dt>
              <dd>Search the directory and open a feed without walking.</dd>
            </dl>
          )}

          <div className="amble-actions amble-motion-controls">
            <button
              type="button"
              aria-pressed={reducedMotion}
              onClick={() => setReducedMotion((value) => !value)}
            >
              Reduce interface motion
            </button>

            <button
              type="button"
              className="amble-primary"
              onClick={() => {
                closePanel();
                focusGame();
              }}
            >
              Return to town
            </button>
          </div>
        </Panel>
      )}
    </main>
  );
}

function StatusScreen({
  testid,
  text,
  retry,
}: {
  testid: string;
  text: string;
  retry?: () => Promise<void>;
}) {
  return (
    <div
      data-testid={testid}
      className="amble-status"
      role={retry ? "alert" : "status"}
    >
      <span>{text}</span>

      {retry && (
        <button type="button" onClick={() => void retry()}>
          Retry
        </button>
      )}
    </div>
  );
}
