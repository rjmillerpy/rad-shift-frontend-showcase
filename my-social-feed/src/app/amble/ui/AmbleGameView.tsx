"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { usePhaserGame } from "../hooks/usePhaserGame";
import {
  BOOTSTRAP_ERROR_MESSAGE,
  CAMERA_ZOOM,
  CAMERA_ZOOM_EVENT,
  CAMERA_ZOOM_OVERVIEW,
  COORDINATE_AXES_DEFAULT_VISIBLE,
  COORDINATE_AXES_TOGGLE_EVENT,
  LOADING_MESSAGE,
  PHASER_HEIGHT_PX,
  PHASER_WIDTH_PX,
} from "../data/constants";
import type { Avatar } from "../data/schema";
import {
  AVATAR_EVENT,
  DESTINATION_EVENT,
  PANEL_EVENT,
} from "../systems/places";

type Props = {
  avatar?: Avatar;
  paused?: boolean;
  destination?: string | null;
};

export default function AmbleGameView({
  avatar,
  paused = false,
  destination = null,
}: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const { status, error } = usePhaserGame(hostRef);
  const [overview, setOverview] = useState(false);
  const [coordsVisible, setCoordsVisible] = useState(
    COORDINATE_AXES_DEFAULT_VISIBLE,
  );

  useLayoutEffect(() => {
    if (!avatar) return;
    window.dispatchEvent(new CustomEvent(AVATAR_EVENT, {
      detail: { avatar },
    }));
  }, [avatar]);

  useLayoutEffect(() => {
    window.dispatchEvent(new CustomEvent(PANEL_EVENT, {
      detail: { open: paused },
    }));
  }, [paused]);

  useLayoutEffect(() => {
    window.dispatchEvent(new CustomEvent(DESTINATION_EVENT, {
      detail: { entityId: destination },
    }));
  }, [destination]);

  function toggleZoom() {
    const next = !overview;
    setOverview(next);
    window.dispatchEvent(new CustomEvent(CAMERA_ZOOM_EVENT, {
      detail: { zoom: next ? CAMERA_ZOOM_OVERVIEW : CAMERA_ZOOM },
    }));
  }

  function toggleCoords() {
    const next = !coordsVisible;
    setCoordsVisible(next);
    window.dispatchEvent(new CustomEvent(COORDINATE_AXES_TOGGLE_EVENT, {
      detail: { visible: next },
    }));
  }

  return (
    <div
      data-testid="amble-canvas-host"
      ref={hostRef}
      className="amble-canvas"
      data-avatar={avatar ? JSON.stringify(avatar) : undefined}
      data-paused={String(paused)}
      data-destination={destination ?? ""}
      style={{
        aspectRatio: `${PHASER_WIDTH_PX} / ${PHASER_HEIGHT_PX}`,
        maxWidth: PHASER_WIDTH_PX,
      }}
    >
      {status === "loading" && (
        <div className="amble-canvas-status" data-testid="amble-loading">
          {LOADING_MESSAGE}
        </div>
      )}

      {status === "error" && (
        <div
          className="amble-canvas-status"
          data-testid="amble-error"
          role="alert"
        >
          {error ?? BOOTSTRAP_ERROR_MESSAGE}
        </div>
      )}

      {process.env.NODE_ENV === "development" && status === "ready" && (
        <div className="amble-debug">
          <button
            type="button"
            onClick={toggleZoom}
            data-testid="amble-zoom-toggle"
          >
            {overview ? `zoom to ${CAMERA_ZOOM}×` : "zoom out"}
          </button>
          <button
            type="button"
            onClick={toggleCoords}
            data-testid="amble-coords-toggle"
          >
            {coordsVisible ? "hide coords" : "show coords"}
          </button>
        </div>
      )}
    </div>
  );
}
