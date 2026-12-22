/**
 * sceneControls against a fake Phaser keyboard, camera, canvas host
 * and scene event emitter. Keys and the emitter are real Phaser objects.
 */
import * as Phaser from "phaser";
import {
  createMovementKeys,
  followWithCamera,
  keysDown,
  listenForDialogue,
  listenForZoom,
} from "@/app/amble/scenes/sceneControls";
import {
  CAMERA_ZOOM,
  CAMERA_ZOOM_EVENT,
  DIALOGUE_CLOSE_EVENT,
  DIALOGUE_OPEN_EVENT,
} from "@/app/amble/data/constants";
import { PANEL_EVENT } from "@/app/amble/systems/places";

const { KeyCodes } = Phaser.Input.Keyboard;

function fakeScene({ keyboard = true, paused = false } = {}) {
  const keys = new Map<number, Phaser.Input.Keyboard.Key>();
  const key = (code: number) => {
    if (!keys.has(code)) keys.set(code, new Phaser.Input.Keyboard.Key(null as never, code));
    return keys.get(code) as Phaser.Input.Keyboard.Key;
  };

  const camera = {
    setBounds: jest.fn(),
    setZoom: jest.fn(),
    startFollow: jest.fn(),
    setDeadzone: jest.fn(),
  };
  const events = new Phaser.Events.EventEmitter();
  const host = document.createElement("div");
  const canvas = document.createElement("canvas");
  host.dataset.paused = String(paused);
  host.appendChild(canvas);

  const resetKeys = jest.fn(() => {
    for (const current of keys.values()) current.reset();
  });

  const scene = {
    game: { canvas },
    input: {
      keyboard: keyboard
        ? {
            addKey: key,
            removeCapture: jest.fn(),
            resetKeys,
            createCursorKeys: () => ({
              up: key(KeyCodes.UP),
              down: key(KeyCodes.DOWN),
              left: key(KeyCodes.LEFT),
              right: key(KeyCodes.RIGHT),
            }),
          }
        : null,
    },
    cameras: { main: camera },
    events,
  } as unknown as Phaser.Scene;
  const press = (code: number) => key(code).onDown(new KeyboardEvent("keydown"));
  return { scene, camera, events, press, resetKeys };
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe("createMovementKeys", () => {
  it("is null without a keyboard", () => {
    expect(createMovementKeys(fakeScene({ keyboard: false }).scene)).toBeNull();
  });

  it("binds arrows, WASD, E to interact and Shift to dash", () => {
    const keys = createMovementKeys(fakeScene().scene)!;
    expect(keys.wasd.W.keyCode).toBe(KeyCodes.W);
    expect(keys.interactKey.keyCode).toBe(KeyCodes.E);
    expect(keys.shiftKey.keyCode).toBe(KeyCodes.SHIFT);
    expect(keys.cursors.left.keyCode).toBe(KeyCodes.LEFT);
  });
});

describe("keysDown", () => {
  it.each([
    [KeyCodes.LEFT, "left"],
    [KeyCodes.A, "left"],
    [KeyCodes.RIGHT, "right"],
    [KeyCodes.D, "right"],
    [KeyCodes.UP, "up"],
    [KeyCodes.W, "up"],
    [KeyCodes.DOWN, "down"],
    [KeyCodes.S, "down"],
  ])("key %i moves %s", (code, direction) => {
    const { scene, press } = fakeScene();
    const keys = createMovementKeys(scene)!;
    press(code);
    expect(keysDown(keys)).toEqual({
      left: false, right: false, up: false, down: false, [direction]: true,
    });
  });
});

describe("followWithCamera", () => {
  it("bounds the camera to the map, zooms and follows the target", () => {
    const { scene, camera } = fakeScene();
    const target = {} as Phaser.GameObjects.GameObject;
    followWithCamera(scene, { x: 1, y: 2, width: 300, height: 400 }, target);
    expect(camera.setBounds).toHaveBeenCalledWith(1, 2, 300, 400);
    expect(camera.setZoom).toHaveBeenCalledWith(CAMERA_ZOOM);
    expect(camera.startFollow).toHaveBeenCalledWith(target, true, expect.any(Number), expect.any(Number));
  });
});

describe("listenForZoom", () => {
  it("applies positive finite development zoom values and stops at shutdown", () => {
    jest.replaceProperty(process, "env", {
      ...process.env,
      NODE_ENV: "development",
    });

    const { scene, camera, events } = fakeScene();
    listenForZoom(scene);

    try {
      const zoom = (value: unknown) =>
        window.dispatchEvent(new CustomEvent(CAMERA_ZOOM_EVENT, {
          detail: { zoom: value },
        }));

      zoom(2);
      zoom("big");
      zoom(0);
      zoom(-1);
      zoom(Number.NaN);
      zoom(Number.POSITIVE_INFINITY);
      window.dispatchEvent(new CustomEvent(CAMERA_ZOOM_EVENT));

      expect(camera.setZoom).toHaveBeenCalledTimes(1);
      expect(camera.setZoom).toHaveBeenCalledWith(2);

      events.emit(Phaser.Scenes.Events.SHUTDOWN);
      zoom(3);
      expect(camera.setZoom).toHaveBeenCalledTimes(1);
    } finally {
      events.emit(Phaser.Scenes.Events.SHUTDOWN);
    }
  });

  it("ignores camera-zoom events in production", () => {
    jest.replaceProperty(process, "env", {
      ...process.env,
      NODE_ENV: "production",
    });

    const { scene, camera, events } = fakeScene();
    listenForZoom(scene);

    try {
      window.dispatchEvent(new CustomEvent(CAMERA_ZOOM_EVENT, {
        detail: { zoom: 2 },
      }));
      expect(camera.setZoom).not.toHaveBeenCalled();
    } finally {
      events.emit(Phaser.Scenes.Events.SHUTDOWN);
    }
  });
});

describe("listenForDialogue", () => {
  it("synchronizes initial pause state, reports open and close, and stops at shutdown", () => {
    const { scene, events, resetKeys } = fakeScene();
    const onChange = jest.fn();
    listenForDialogue(scene, onChange);

    try {
      expect(onChange.mock.calls).toEqual([[false]]);
      expect(resetKeys).toHaveBeenCalledTimes(1);

      window.dispatchEvent(new Event(DIALOGUE_OPEN_EVENT));
      window.dispatchEvent(new Event(DIALOGUE_CLOSE_EVENT));
      expect(onChange.mock.calls).toEqual([[false], [true], [false]]);
      expect(resetKeys).toHaveBeenCalledTimes(3);

      events.emit(Phaser.Scenes.Events.SHUTDOWN);
      window.dispatchEvent(new Event(DIALOGUE_OPEN_EVENT));
      window.dispatchEvent(new CustomEvent(PANEL_EVENT, {
        detail: { open: true },
      }));
      expect(onChange).toHaveBeenCalledTimes(3);
      expect(resetKeys).toHaveBeenCalledTimes(3);
    } finally {
      events.emit(Phaser.Scenes.Events.SHUTDOWN);
    }
  });

  it("honours an initially open panel and waits for both pause sources to close", () => {
    const { scene, events } = fakeScene({ paused: true });
    const onChange = jest.fn();
    listenForDialogue(scene, onChange);

    try {
      expect(onChange.mock.calls).toEqual([[true]]);

      window.dispatchEvent(new Event(DIALOGUE_OPEN_EVENT));
      window.dispatchEvent(new CustomEvent(PANEL_EVENT, {
        detail: { open: false },
      }));
      expect(onChange.mock.calls).toEqual([[true], [true], [true]]);

      window.dispatchEvent(new Event(DIALOGUE_CLOSE_EVENT));
      expect(onChange.mock.calls).toEqual([[true], [true], [true], [false]]);
    } finally {
      events.emit(Phaser.Scenes.Events.SHUTDOWN);
    }
  });
});
