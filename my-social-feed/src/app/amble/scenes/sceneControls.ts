import * as Phaser from "phaser";
import {
  CAMERA_DEADZONE_HEIGHT_PX,
  CAMERA_DEADZONE_WIDTH_PX,
  CAMERA_LERP,
  CAMERA_ZOOM,
  CAMERA_ZOOM_EVENT,
  DIALOGUE_CLOSE_EVENT,
  DIALOGUE_OPEN_EVENT,
} from "../data/constants";
import { PANEL_EVENT } from "../systems/places";
import type { KeysDown } from "../systems/movement";

export type MovementKeys = {
  cursors: Phaser.Types.Input.Keyboard.CursorKeys;
  wasd: Record<"W" | "A" | "S" | "D", Phaser.Input.Keyboard.Key>;
  interactKey: Phaser.Input.Keyboard.Key;
  shiftKey: Phaser.Input.Keyboard.Key;
};

export function createMovementKeys(scene: Phaser.Scene): MovementKeys | null {
  const keyboard = scene.input.keyboard;
  if (!keyboard) return null;
  const { KeyCodes } = Phaser.Input.Keyboard;
  const cursors = keyboard.createCursorKeys();

  if (typeof keyboard.removeCapture === "function") {
    for (const code of [
      KeyCodes.SPACE,
      KeyCodes.LEFT,
      KeyCodes.RIGHT,
      KeyCodes.UP,
      KeyCodes.DOWN,
      KeyCodes.SHIFT,
    ]) {
      if (code !== undefined) keyboard.removeCapture(code);
    }
  }

  return {
    cursors,
    wasd: {
      W: keyboard.addKey(KeyCodes.W, false),
      A: keyboard.addKey(KeyCodes.A, false),
      S: keyboard.addKey(KeyCodes.S, false),
      D: keyboard.addKey(KeyCodes.D, false),
    },
    interactKey: keyboard.addKey(KeyCodes.E, false),
    shiftKey: keyboard.addKey(KeyCodes.SHIFT, false),
  };
}

export function keysDown({
  cursors,
  wasd,
}: Pick<MovementKeys, "cursors" | "wasd">): KeysDown {
  return {
    left: cursors.left.isDown || wasd.A.isDown,
    right: cursors.right.isDown || wasd.D.isDown,
    up: cursors.up.isDown || wasd.W.isDown,
    down: cursors.down.isDown || wasd.S.isDown,
  };
}

type Bounds = { x: number; y: number; width: number; height: number };

export function followWithCamera(
  scene: Phaser.Scene,
  bounds: Bounds,
  target: Phaser.GameObjects.GameObject,
): void {
  const cam = scene.cameras.main;
  cam.setBounds(bounds.x, bounds.y, bounds.width, bounds.height);
  cam.setZoom(CAMERA_ZOOM);
  cam.startFollow(target, true, CAMERA_LERP, CAMERA_LERP);
  cam.setDeadzone(CAMERA_DEADZONE_WIDTH_PX, CAMERA_DEADZONE_HEIGHT_PX);
}

export function listenUntilShutdown(
  scene: Phaser.Scene,
  listeners: Record<string, EventListener>,
): void {
  if (typeof window === "undefined") return;

  for (const [type, listener] of Object.entries(listeners)) {
    window.addEventListener(type, listener);
  }

  const cleanup = () => {
    for (const [type, listener] of Object.entries(listeners)) {
      window.removeEventListener(type, listener);
    }
    scene.events.off(Phaser.Scenes.Events.SHUTDOWN, cleanup);
    scene.events.off(Phaser.Scenes.Events.DESTROY, cleanup);
  };

  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup);
  scene.events.once(Phaser.Scenes.Events.DESTROY, cleanup);
}

export function listenForZoom(scene: Phaser.Scene): void {
  if (process.env.NODE_ENV !== "development") return;

  listenUntilShutdown(scene, {
    [CAMERA_ZOOM_EVENT]: (event) => {
      const zoom = (event as CustomEvent<{ zoom?: number }>).detail?.zoom;
      if (typeof zoom === "number" && Number.isFinite(zoom) && zoom > 0) {
        scene.cameras.main.setZoom(zoom);
      }
    },
  });
}

export function listenForDialogue(
  scene: Phaser.Scene,
  onChange: (open: boolean) => void,
): void {
  let dialogue = false;
  let panel = scene.game.canvas.parentElement?.dataset.paused === "true";

  const sync = () => {
    scene.input.keyboard?.resetKeys();
    onChange(dialogue || panel);
  };

  listenUntilShutdown(scene, {
    [DIALOGUE_OPEN_EVENT]: () => {
      dialogue = true;
      sync();
    },
    [DIALOGUE_CLOSE_EVENT]: () => {
      dialogue = false;
      sync();
    },
    [PANEL_EVENT]: (event) => {
      panel = Boolean((event as CustomEvent<{ open: boolean }>).detail?.open);
      sync();
    },
    blur: sync,
    focusin: sync,
  });

  sync();
}

/**
 * Only the canvas and unfocused document own walking shortcuts.
 * Phaser captures no native editing or button keys.
 */
export function gameOwnsKeyboard(scene: Phaser.Scene): boolean {
  const active = document.activeElement;
  return (
    active === null ||
    active === document.body ||
    active === document.documentElement ||
    active === scene.game.canvas
  );
}

export function bindGameKeyboard(
  scene: Phaser.Scene,
  paused: () => boolean,
): void {
  const canvas = scene.game.canvas;
  canvas.tabIndex = 0;
  canvas.setAttribute("aria-label", "Amble town. Arrow keys or WASD to walk, E to interact.");

  const focus = () => canvas.focus({ preventScroll: true });
  canvas.addEventListener("pointerdown", focus);

  const remove = () => canvas.removeEventListener("pointerdown", focus);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, remove);
  scene.events.once(Phaser.Scenes.Events.DESTROY, remove);

  listenUntilShutdown(scene, {
    keydown: (event) => {
      const key = event as KeyboardEvent;
      if (
        paused() ||
        !gameOwnsKeyboard(scene) ||
        key.defaultPrevented ||
        key.isComposing ||
        key.ctrlKey ||
        key.metaKey ||
        key.altKey
      ) return;

      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(key.key)) {
        key.preventDefault();
      }
    },
  });
}
