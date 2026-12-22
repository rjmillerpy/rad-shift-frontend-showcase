jest.mock("@/app/amble/data/town", () =>
  jest.requireActual("@/app/amble/data/town"),
);

jest.mock("@/app/amble/character/composeAvatar", () => ({
  composeAvatarSheetToCanvas: jest.fn(),
  composeAvatarToCanvas: jest.fn(),
  composeResidentSheetToCanvas: jest.fn(),
}));

import * as Phaser from "phaser";
import {
  CAMERA_DEADZONE_HEIGHT_PX,
  CAMERA_DEADZONE_WIDTH_PX,
  CAMERA_LERP,
  CAMERA_ZOOM,
  DIALOGUE_CLOSE_EVENT,
  DIALOGUE_OPEN_EVENT,
  INTERACT_EVENT,
  INTERACT_HINT_EVENT,
  SCENE_KEYS,
} from "@/app/amble/data/constants";
import type { EntityAnchor } from "@/app/amble/data/schema";
import { TOWN } from "@/app/amble/data/town";
import {
  LOCATION_EVENT,
  PANEL_EVENT,
  type PlayerLocation,
} from "@/app/amble/systems/places";
import {
  bindWorldMotion,
  motionReduced,
} from "@/app/amble/rendering/motion";
import {
  captureEvents,
  outdoorHarness,
  send,
  tile,
  type OutdoorHarness,
} from "../../../test-utils/ambleOutdoorScene";

let world: OutdoorHarness;

beforeEach(() => {
  world = outdoorHarness();
  jest.spyOn(Math, "random").mockReturnValue(0.5);
});

afterEach(() => {
  world.dispose();
  jest.restoreAllMocks();
});

describe("Outdoor scene arrival and return", () => {
  it("starts on the public arrival tile with a bounded following camera", () => {
    const locations = captureEvents<PlayerLocation>(LOCATION_EVENT);

    try {
      world.boot();

      expect(world.avatar()).toMatchObject({ x: 848, y: 432 });
      expect(world.camera.setBounds).toHaveBeenCalledWith(0, 0, 1280, 960);
      expect(world.camera.setZoom).toHaveBeenCalledWith(CAMERA_ZOOM);
      expect(world.camera.startFollow).toHaveBeenCalledWith(
        world.avatar(),
        true,
        CAMERA_LERP,
        CAMERA_LERP,
      );
      expect(world.camera.setDeadzone).toHaveBeenCalledWith(
        CAMERA_DEADZONE_WIDTH_PX,
        CAMERA_DEADZONE_HEIGHT_PX,
      );
      expect(world.camera.centerOn).toHaveBeenCalledWith(848, 432);

      expect(locations.details).toEqual([{
        mapId: TOWN.map.id,
        position: tile(26, 13),
        outside: tile(26, 13),
      }]);

      expect(world.images.some((image) => image.texture.includes("-back-")))
        .toBe(true);
      expect(world.canvas.tabIndex).toBe(0);
      expect(world.canvas.getAttribute("aria-label")).toContain("WASD");
    } finally {
      locations.remove();
    }
  });

  const invalidReturns: Parameters<OutdoorHarness["boot"]>[0][] = [
    {},
    { returnSpawnX: 120 },
    { returnSpawnY: 130 },
    { returnSpawnX: Number.NaN, returnSpawnY: 130 },
    { returnSpawnX: 120, returnSpawnY: Number.POSITIVE_INFINITY },
    // The middle of the public pond.
    { returnSpawnX: 272, returnSpawnY: 752 },
    // Beyond the map boundary.
    { returnSpawnX: -100, returnSpawnY: 432 },
  ];

  it.each(invalidReturns.map((data) => [data] as const))(
    "rejects an unusable saved return position %j",
    (data) => {
      world.boot(data);
      expect(world.avatar()).toMatchObject({ x: 848, y: 432 });
      expect(world.camera.centerOn).toHaveBeenCalledWith(848, 432);
    },
  );

  it("restores exact fractional coordinates after leaving a place", () => {
    world.boot({ returnSpawnX: 880.25, returnSpawnY: 400.5 });

    expect(world.avatar()).toMatchObject({ x: 880.25, y: 400.5 });
    expect(world.camera.centerOn).toHaveBeenCalledWith(880.25, 400.5);
  });

  it("enters the café with the precise outdoor return position", () => {
    const interactions = captureEvents<{ entity: EntityAnchor }>(INTERACT_EVENT);
    const hints = captureEvents<{
      entityId: string | null;
      label: string | null;
    }>(INTERACT_HINT_EVENT);

    try {
      world.boot({ returnSpawnX: 880, returnSpawnY: 400 });

      // A returning player faces south. Turn toward the door without moving.
      world.down(world.codes.UP);
      world.scene.update(1000, 0);
      world.up(world.codes.UP);

      expect(hints.details).toContainEqual({
        entityId: "building-cafe",
        label: "E · Enter the café",
      });

      const before = { x: world.avatar().x, y: world.avatar().y };
      world.tap(world.codes.E, 1010);

      expect(world.start).toHaveBeenCalledTimes(1);
      expect(world.start).toHaveBeenCalledWith(SCENE_KEYS.INTERIOR, {
        interiorMapId: "demo-cafe-interior",
        buildingId: "building-cafe",
        returnSpawnX: before.x,
        returnSpawnY: before.y,
      });

      expect(interactions.details).toEqual([]);
      expect(hints.details[hints.details.length - 1]).toEqual({
        entityId: null,
        label: null,
      });
      expect(world.events.listenerCount(Phaser.Scenes.Events.POST_UPDATE))
        .toBe(0);
    } finally {
      hints.remove();
      interactions.remove();
    }
  });

  it("opens a sign interaction once per press without starting another scene", () => {
    const interactions = captureEvents<{ entity: EntityAnchor }>(INTERACT_EVENT);

    try {
      world.boot({ returnSpawnX: 560, returnSpawnY: 368 });

      world.down(world.codes.E);
      world.scene.update(1000, 0);
      world.scene.update(1016, 16);
      world.up(world.codes.E);

      expect(interactions.details).toEqual([{
        entity: {
          id: "welcome-sign",
          type: "sign",
          position: tile(17, 12),
        },
      }]);

      expect(world.start).not.toHaveBeenCalled();

      world.tap(world.codes.E, 1100);
      expect(interactions.details).toHaveLength(2);
    } finally {
      interactions.remove();
    }
  });

  it("does not open a dialogue or change maps in an empty street", () => {
    const interactions = captureEvents<unknown>(INTERACT_EVENT);

    try {
      world.boot();
      world.tap(world.codes.E);

      expect(interactions.details).toEqual([]);
      expect(world.start).not.toHaveBeenCalled();
      expect(world.layer(33).operations).toEqual([]);
    } finally {
      interactions.remove();
    }
  });
});

describe("Movement and keyboard ownership", () => {
  it("walks with arrows and WASD and accelerates during a moving dash", () => {
    world.boot();
    const player = world.avatar();

    world.down(world.codes.RIGHT);
    world.scene.update(1000, 10);
    world.up(world.codes.RIGHT);

    expect(player.x).toBeCloseTo(849.8);
    expect(player.y).toBe(432);

    world.down(world.codes.D);
    world.down(world.codes.SHIFT);
    world.scene.update(1100, 10);
    world.up(world.codes.SHIFT);

    expect(player.x).toBeCloseTo(855.2);

    world.scene.update(1300, 10);
    world.up(world.codes.D);
    expect(player.x).toBeCloseTo(857);

    world.down(world.codes.W);
    world.scene.update(1400, 10);
    world.up(world.codes.W);

    expect(player.x).toBeCloseTo(857);
    expect(player.y).toBeCloseTo(430.2);
  });

  it("does not turn a stationary Shift press into a later dash", () => {
    world.boot();
    world.tap(world.codes.SHIFT, 1000);
    world.down(world.codes.LEFT);
    world.scene.update(1010, 10);
    world.up(world.codes.LEFT);

    expect(world.avatar().x).toBeCloseTo(846.2);
    expect(world.avatar().y).toBe(432);
  });

  it("stops at the pond edge without crossing into blocked water", () => {
    // The pond begins at x=192. The avatar's box is 16 whole pixels, so its centre stays short of 185.
    world.boot({ returnSpawnX: 182, returnSpawnY: 752 });

    world.down(world.codes.RIGHT);
    for (let frame = 0; frame < 12; frame += 1) {
      world.scene.update(1000 + frame * 16, 16);
    }
    world.up(world.codes.RIGHT);

    expect(world.avatar().x).toBeGreaterThanOrEqual(182);
    expect(world.avatar().x).toBeLessThan(185);
    expect(world.avatar().y).toBe(752);

    const stoppedAt = world.avatar().x;
    world.down(world.codes.LEFT);
    world.scene.update(1300, 16);
    world.up(world.codes.LEFT);
    expect(world.avatar().x).toBeLessThan(stoppedAt);
  });

  it("cancels a dash when dialogue opens and waits for both overlays to close", () => {
    world.boot();
    world.down(world.codes.RIGHT);
    world.down(world.codes.SHIFT);
    world.scene.update(1000, 10);

    const stoppedAt = world.avatar().x;
    expect(stoppedAt).toBeCloseTo(853.4);

    send(DIALOGUE_OPEN_EVENT);
    send(PANEL_EVENT, { open: true });

    world.down(world.codes.RIGHT);
    world.scene.update(1010, 10);
    expect(world.avatar().x).toBe(stoppedAt);

    send(DIALOGUE_CLOSE_EVENT);
    world.down(world.codes.RIGHT);
    world.scene.update(1020, 10);
    expect(world.avatar().x).toBe(stoppedAt);

    send(PANEL_EVENT, { open: false });
    world.scene.update(1030, 10);
    expect(world.avatar().x).toBe(stoppedAt);

    world.down(world.codes.RIGHT);
    world.scene.update(1040, 10);
    world.up(world.codes.RIGHT);
    expect(world.avatar().x).toBeCloseTo(stoppedAt + 1.8);
  });

  it("respects an initially open panel and discards interaction presses during it", () => {
    const interactions = captureEvents<unknown>(INTERACT_EVENT);

    try {
      world.host.dataset.paused = "true";
      world.boot({ returnSpawnX: 560, returnSpawnY: 368 });
      world.tap(world.codes.E);

      expect(interactions.details).toEqual([]);
      send(PANEL_EVENT, { open: false });
      world.scene.update(1050, 16);
      expect(interactions.details).toEqual([]);

      world.tap(world.codes.E, 1100);
      expect(interactions.details).toHaveLength(1);
    } finally {
      interactions.remove();
    }
  });

  it("does not steal movement or scrolling from an active text input", () => {
    world.boot();
    const input = document.createElement("input");
    world.host.appendChild(input);
    input.focus();

    world.down(world.codes.RIGHT);
    world.scene.update(1000, 16);
    expect(world.avatar().x).toBe(848);

    const editing = new KeyboardEvent("keydown", {
      key: "ArrowRight",
      cancelable: true,
    });
    window.dispatchEvent(editing);
    expect(editing.defaultPrevented).toBe(false);

    world.canvas.dispatchEvent(new Event("pointerdown"));
    expect(document.activeElement).toBe(world.canvas);

    const walking = new KeyboardEvent("keydown", {
      key: "ArrowRight",
      cancelable: true,
    });
    window.dispatchEvent(walking);
    expect(walking.defaultPrevented).toBe(true);

    world.down(world.codes.RIGHT);
    world.scene.update(1100, 10);
    expect(world.avatar().x).toBeCloseTo(849.8);

    world.shutdown();
    input.focus();
    world.canvas.dispatchEvent(new Event("pointerdown"));
    expect(document.activeElement).toBe(input);

    const after = new KeyboardEvent("keydown", {
      key: "ArrowRight",
      cancelable: true,
    });
    window.dispatchEvent(after);
    expect(after.defaultPrevented).toBe(false);
  });

  it("still renders the town and residents without a keyboard", () => {
    world.input.keyboard = null;
    world.boot();
    world.scene.update(1000, 16);

    expect(world.avatar()).toMatchObject({ x: 848, y: 432 });
    expect(world.images.some((image) =>
      image.texture.startsWith("amble-roamers-"),
    )).toBe(true);

    expect(world.start).not.toHaveBeenCalled();
  });

  it.each(["shutdown", "destroy"])(
    "removes live roamers and their texture on %s",
    (event) => {
      world.boot();
      world.scene.update(1000, 16);

      const roamer = world.images.find((image) =>
        image.texture.startsWith("amble-roamers-"),
      )!;

      expect(roamer).toBeDefined();
      expect(world.store.has(roamer.texture)).toBe(true);

      world.events.emit(event);
      world.events.emit(Phaser.Scenes.Events.SHUTDOWN);
      world.events.emit(Phaser.Scenes.Events.DESTROY);

      expect(roamer.destroy).toHaveBeenCalledTimes(1);
      expect(world.store.has(roamer.texture)).toBe(false);
      expect(world.textures.remove.mock.calls.filter(
        ([key]) => key === roamer.texture,
      )).toHaveLength(1);

      const resets = world.keyboard.resetKeys.mock.calls.length;
      send(DIALOGUE_OPEN_EVENT);
      send(PANEL_EVENT, { open: true });
      expect(world.keyboard.resetKeys).toHaveBeenCalledTimes(resets);
    },
  );
});

describe("Reduced camera motion", () => {
  it.each([
    ["true", false, true],
    ["false", true, false],
    [undefined, true, true],
    [undefined, false, false],
    ["system", true, true],
  ] as const)(
    "resolves override %s and system preference %s",
    (explicit, system, expected) => {
      expect(motionReduced(explicit, system)).toBe(expected);
    },
  );

  it("immediately stops camera easing, shake, pan and zoom on a live change", async () => {
    world.boot();

    expect(world.camera.setLerp).toHaveBeenLastCalledWith(
      CAMERA_LERP,
      CAMERA_LERP,
    );
    expect(world.camera.shakeEffect.reset).not.toHaveBeenCalled();

    world.host.dataset.reducedMotion = "true";
    await Promise.resolve();

    expect(world.camera.setLerp).toHaveBeenLastCalledWith(1, 1);
    expect(world.camera.shakeEffect.reset).toHaveBeenCalledTimes(1);
    expect(world.camera.panEffect.reset).toHaveBeenCalledTimes(1);
    expect(world.camera.zoomEffect.reset).toHaveBeenCalledTimes(1);

    world.host.dataset.reducedMotion = "true";
    await Promise.resolve();
    expect(world.camera.shakeEffect.reset).toHaveBeenCalledTimes(1);

    world.host.dataset.reducedMotion = "false";
    await Promise.resolve();
    expect(world.camera.setLerp).toHaveBeenLastCalledWith(
      CAMERA_LERP,
      CAMERA_LERP,
    );

    world.shutdown();
    const calls = world.camera.setLerp.mock.calls.length;
    world.host.dataset.reducedMotion = "true";
    await Promise.resolve();
    expect(world.camera.setLerp).toHaveBeenCalledTimes(calls);
  });

  it("observes system changes until destruction and honours a manual override", async () => {
    const original = Object.getOwnPropertyDescriptor(window, "matchMedia");
    const media = new EventTarget();
    const remove = jest.spyOn(media, "removeEventListener");

    let matches = true;
    Object.defineProperty(media, "matches", {
      get: () => matches,
    });

    Object.defineProperty(window, "matchMedia", {
      configurable: true,
      value: jest.fn(() => media),
    });

    try {
      world.host.dataset.reducedMotion = "system";
      const changed = jest.fn((_value: boolean) => undefined);
      bindWorldMotion(world.scene, changed);

      expect(changed.mock.calls).toEqual([[true]]);
      expect(world.camera.setLerp).toHaveBeenLastCalledWith(1, 1);

      matches = false;
      media.dispatchEvent(new Event("change"));
      expect(changed.mock.calls).toEqual([[true], [false]]);

      world.host.dataset.reducedMotion = "false";
      await Promise.resolve();

      matches = true;
      media.dispatchEvent(new Event("change"));
      expect(changed.mock.calls).toEqual([[true], [false]]);

      world.events.emit(Phaser.Scenes.Events.DESTROY);
      expect(remove).toHaveBeenCalledTimes(1);
      expect(remove.mock.calls[0][0]).toBe("change");

      world.host.dataset.reducedMotion = "true";
      media.dispatchEvent(new Event("change"));
      await Promise.resolve();
      expect(changed.mock.calls).toEqual([[true], [false]]);
    } finally {
      if (original) {
        Object.defineProperty(window, "matchMedia", original);
      } else {
        Reflect.deleteProperty(window, "matchMedia");
      }
    }
  });
});
