import type * as Phaser from "phaser";
import {
  CAMERA_ZOOM,
  PHASER_HEIGHT_PX,
  PHASER_WIDTH_PX,
} from "../data/constants";

export type CameraRectangle = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export const INTERIOR_BACKDROP = "#202a35";
export const INTERIOR_MARGIN = 12;

/**
 * Phaser camera bounds are expressed in world pixels. An axis smaller
 * than the visible area needs bounds at least as large as that area,
 * otherwise the camera clamps to one side of the room.
 */
export function interiorCameraBounds(
  bounds: CameraRectangle,
  viewportWidth: number,
  viewportHeight: number,
  zoom: number,
): CameraRectangle {
  const visibleWidth = viewportWidth / zoom;
  const visibleHeight = viewportHeight / zoom;

  const width = Math.max(
    visibleWidth,
    bounds.width + INTERIOR_MARGIN * 2,
  );

  const height = Math.max(
    visibleHeight,
    bounds.height + INTERIOR_MARGIN * 2,
  );

  return {
    x: bounds.x + (bounds.width - width) / 2,
    y: bounds.y + (bounds.height - height) / 2,
    width,
    height,
  };
}

/**
 * Preserve the normal walking zoom for large rooms. Rooms that fit
 * at the standard zoom get enough breathing room on all four sides.
 */
export function interiorZoom(
  bounds: CameraRectangle,
  viewportWidth: number,
  viewportHeight: number,
  requestedZoom: number,
): number {
  if (
    bounds.width * requestedZoom > viewportWidth ||
    bounds.height * requestedZoom > viewportHeight
  ) {
    return requestedZoom;
  }

  return Math.min(
    requestedZoom,
    viewportWidth / (bounds.width + INTERIOR_MARGIN * 2),
    viewportHeight / (bounds.height + INTERIOR_MARGIN * 2),
  );
}

export function configureInteriorCamera(
  scene: Phaser.Scene,
  bounds: CameraRectangle,
  player: Phaser.GameObjects.Image,
): void {
  const camera = scene.cameras.main;

  camera.setBackgroundColor?.(INTERIOR_BACKDROP);

  let lastWidth = -1;
  let lastHeight = -1;
  let appliedZoom = -1;
  let requestedZoom = camera.zoom || CAMERA_ZOOM;

  const sync = () => {
    const width = camera.width || PHASER_WIDTH_PX;
    const height = camera.height || PHASER_HEIGHT_PX;
    const currentZoom = camera.zoom || CAMERA_ZOOM;

    if (
      width === lastWidth &&
      height === lastHeight &&
      currentZoom === appliedZoom
    ) return;

    if (appliedZoom > 0 && currentZoom !== appliedZoom) {
      requestedZoom = currentZoom;
    }

    const zoom = interiorZoom(
      bounds,
      width,
      height,
      requestedZoom,
    );

    if (zoom !== currentZoom) camera.setZoom(zoom);

    const framed = interiorCameraBounds(bounds, width, height, zoom);

    camera.setBounds(
      framed.x,
      framed.y,
      framed.width,
      framed.height,
    );

    camera.centerOn(player.x, player.y);

    lastWidth = width;
    lastHeight = height;
    appliedZoom = zoom;
  };

  sync();

  // Read three scalar properties each frame. Recompute framing only
  // when the viewport or requested zoom actually changes.
  scene.events.on("postupdate", sync);

  const cleanup = () => {
    scene.events.off("postupdate", sync);
    scene.events.off("shutdown", cleanup);
    scene.events.off("destroy", cleanup);
  };

  scene.events.once("shutdown", cleanup);
  scene.events.once("destroy", cleanup);
}
