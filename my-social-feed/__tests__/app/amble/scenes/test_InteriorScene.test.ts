/**
 * InteriorScene runs against whichever town this build ships.
 * The shared harness supplies Phaser services and records rendering.
 */
import * as Phaser from "phaser";
import {
  CAMERA_DEADZONE_HEIGHT_PX,
  CAMERA_DEADZONE_WIDTH_PX,
  CAMERA_LERP,
  CAMERA_ZOOM,
  CAMERA_ZOOM_EVENT,
  DIALOGUE_CLOSE_EVENT,
  DIALOGUE_OPEN_EVENT,
  INTERACT_EVENT,
  INTERACT_HINT_EVENT,
  SCENE_KEYS,
} from "@/app/amble/data/constants";
import {
  AVATAR_FRAME_HEIGHT,
  AVATAR_SHEET_WIDTH,
} from "@/app/amble/character/constants";
import { TOWN } from "@/app/amble/data/town";
import type { InteriorMap } from "@/app/amble/data/schema";
import { characterDepth, DEPTH } from "@/app/amble/rendering/worldModel";
import {
  boot,
  centre,
  expectLayeredInterior,
  RETURN,
  TILE,
  type BootData,
} from "../../../../test-utils/ambleInteriorScene";

const interiors = Object.values(TOWN.interiors);
const enteredFromOutside = (room: InteriorMap) =>
  TOWN.map.entities.some((e) => e.interiorMapId === room.id);
const walkable = (room: InteriorMap, x: number, y: number) =>
  room.layers.collision[y]?.[x] === 0;

/** A ground floor with an NPC you can face from the tile south of it. */
const ROOM = interiors.find((room) =>
  enteredFromOutside(room) &&
  room.entryFacing === "north" &&
  room.entities.some((e) =>
    e.type === "npc" && walkable(room, e.position.tileX, e.position.tileY + 1),
  ),
) as InteriorMap;

const NPC = ROOM.entities.find((e) =>
  e.type === "npc" && walkable(ROOM, e.position.tileX, e.position.tileY + 1),
)!;

/** A ground floor with a staircase up. */
const STAIRS_ROOM = interiors.find((room) =>
  enteredFromOutside(room) && room.staircases.length > 0,
) as InteriorMap;

describe("InteriorScene", () => {
  const { KeyCodes } = Phaser.Input.Keyboard;
  let world: ReturnType<typeof boot> | null = null;
  const hints: (string | null)[] = [];
  const interactions: unknown[] = [];
  const onHint = (e: Event) => hints.push((e as CustomEvent).detail.entityId);
  const onInteract = (e: Event) => interactions.push((e as CustomEvent).detail.entity);
  const enter = (data: BootData) => (world = boot(data));
  const faceNpc = () => enter({
    interiorMapId: ROOM.id,
    spawnTileX: NPC.position.tileX,
    spawnTileY: NPC.position.tileY + 1,
  });

  beforeEach(() => {
    hints.length = 0;
    interactions.length = 0;
    window.addEventListener(INTERACT_HINT_EVENT, onHint);
    window.addEventListener(INTERACT_EVENT, onInteract);
  });

  afterEach(() => {
    world?.shutdown();
    world = null;
    window.removeEventListener(INTERACT_HINT_EVENT, onHint);
    window.removeEventListener(INTERACT_EVENT, onInteract);
    jest.restoreAllMocks();
  });

  it("finds the rooms it needs in this town", () => {
    expect(ROOM).toBeDefined();
    expect(STAIRS_ROOM).toBeDefined();
  });

  it("draws the map, anchors and composed avatar, and points the camera at the avatar", () => {
    const interior = enter({ interiorMapId: ROOM.id });
    const {
      texts, images, textures, texture, camera, avatar, start, backgroundRects,
    } = interior;
    const { width, height, exitTile, staircases } = ROOM;
    const x = centre(exitTile.tileX);
    const y = centre(exitTile.tileY);

    expectLayeredInterior(interior, ROOM);

    const rects = backgroundRects();

    expect(rects).toContainEqual({
      x: x - 14,
      y: y - 13,
      width: 28,
      height: 26,
    });

    expect(texts.filter((label) => label.text === "exit")).toEqual([
      expect.objectContaining({ x, y: y - 16, depth: DEPTH.labels }),
    ]);

    const stairMarkers = texts.filter((label) =>
      ["↑", "↓"].includes(label.text),
    );

    expect(stairMarkers).toHaveLength(staircases.length);

    for (const stair of staircases) {
      const sx = centre(stair.tileX);
      const sy = centre(stair.tileY);

      expect(stairMarkers).toEqual(expect.arrayContaining([
        expect.objectContaining({
          x: sx,
          y: sy - 16,
          text: stair.label?.startsWith("Up") ? "↑" : "↓",
          depth: DEPTH.labels,
        }),
      ]));

      expect(rects).toContainEqual({
        x: sx - 14,
        y: sy - 14,
        width: 28,
        height: 28,
      });
    }

    expect(images.filter((image) => image.texture === "amble-player")).toHaveLength(1);
    expect(avatar()).toMatchObject({ x, y, texture: "amble-player" });
    expect(textures.createCanvas).toHaveBeenCalledWith(
      "amble-player", AVATAR_SHEET_WIDTH, AVATAR_FRAME_HEIGHT,
    );
    expect(texture.refresh).toHaveBeenCalledTimes(1);
    expect(texture.setFilter).toHaveBeenCalledWith(Phaser.Textures.FilterMode.NEAREST);
    expect(avatar().setDisplaySize).toHaveBeenCalledWith(25.6, 32);
    expect(avatar().depth).toBe(characterDepth(y + 14.4, height * TILE));

    expect(camera.setBounds).toHaveBeenCalledWith(0, 0, width * TILE, height * TILE);
    expect(camera.setZoom).toHaveBeenCalledWith(CAMERA_ZOOM);
    expect(camera.startFollow).toHaveBeenCalledWith(avatar(), true, CAMERA_LERP, CAMERA_LERP);
    expect(camera.setDeadzone).toHaveBeenCalledWith(
      CAMERA_DEADZONE_WIDTH_PX, CAMERA_DEADZONE_HEIGHT_PX,
    );
    expect(camera.centerOn).toHaveBeenCalledWith(x, y);
    expect(start).not.toHaveBeenCalled();
  });

  it("bounces straight back to the overworld for an unknown interior id", () => {
    const { start, graphics, images, texts, scene } = enter({
      interiorMapId: "no-such-interior",
    });
    expect(start).toHaveBeenCalledWith(SCENE_KEYS.AMBLE, RETURN);
    expect(graphics).toHaveLength(0);
    expect(images).toHaveLength(0);
    expect(texts).toHaveLength(0);
    expect(() => scene.update(0, 16)).not.toThrow();
    expect(hints).toEqual([]);
  });

  it("hints the exit on entry and leaves to the overworld return point on E", () => {
    const { scene, start, tap } = enter({ interiorMapId: ROOM.id });
    scene.update(0, 16);
    scene.update(0, 16);
    expect(hints).toEqual(["__exit__"]);

    tap(KeyCodes.E);
    expect(hints).toEqual(["__exit__", null]);
    expect(start).toHaveBeenCalledTimes(1);
    expect(start).toHaveBeenCalledWith(SCENE_KEYS.AMBLE, RETURN);
    expect(interactions).toEqual([]);
  });

  it("takes a staircase to its target floor, keeping the overworld return point", () => {
    const stair = STAIRS_ROOM.staircases[0];
    const { start, tap, avatar } = enter({
      interiorMapId: STAIRS_ROOM.id,
      spawnTileX: stair.tileX,
      spawnTileY: stair.tileY,
      spawnFacing: "south",
    });
    expect(avatar()).toMatchObject({ x: centre(stair.tileX), y: centre(stair.tileY) });

    tap(KeyCodes.E);
    expect(hints).toEqual(["__stair_0__", null]);
    expect(start).toHaveBeenCalledWith(SCENE_KEYS.INTERIOR, {
      interiorMapId: stair.targetMapId,
      ...RETURN,
      spawnTileX: stair.targetTileX,
      spawnTileY: stair.targetTileY,
      spawnFacing: stair.targetFacing,
    });
  });

  it("raises an interact event for the entity the avatar faces", () => {
    const { tap, start } = faceNpc();
    tap(KeyCodes.E);
    expect(hints).toEqual([NPC.id]);
    expect(interactions).toEqual([NPC]);
    expect(start).not.toHaveBeenCalled();
  });

  it("ignores E while a dialogue is open, and answers again once it closes", () => {
    const { tap } = faceNpc();
    window.dispatchEvent(new CustomEvent(DIALOGUE_OPEN_EVENT));
    tap(KeyCodes.E);
    expect(interactions).toEqual([]);

    window.dispatchEvent(new CustomEvent(DIALOGUE_CLOSE_EVENT));
    tap(KeyCodes.E);
    expect(interactions).toEqual([NPC]);
  });

  it("applies valid camera-zoom events in development until shutdown", () => {
    jest.replaceProperty(process, "env", {
      ...process.env,
      NODE_ENV: "development",
    });

    const { camera, shutdown } = enter({ interiorMapId: ROOM.id });
    const zoom = (detail?: unknown) =>
      window.dispatchEvent(new CustomEvent(CAMERA_ZOOM_EVENT, { detail }));
    camera.setZoom.mockClear();

    zoom({ zoom: 0.2 });
    zoom({ zoom: "big" });
    zoom({ zoom: 0 });
    zoom({ zoom: -1 });
    zoom({ zoom: Number.NaN });
    zoom({ zoom: Number.POSITIVE_INFINITY });
    zoom();
    expect(camera.setZoom.mock.calls).toEqual([[0.2]]);

    shutdown();
    zoom({ zoom: 3 });
    expect(camera.setZoom).toHaveBeenCalledTimes(1);
  });

  it("ignores debug camera-zoom events in production", () => {
    jest.replaceProperty(process, "env", {
      ...process.env,
      NODE_ENV: "production",
    });

    const { camera } = enter({ interiorMapId: ROOM.id });
    camera.setZoom.mockClear();

    window.dispatchEvent(new CustomEvent(CAMERA_ZOOM_EVENT, {
      detail: { zoom: 0.2 },
    }));

    expect(camera.setZoom).not.toHaveBeenCalled();
  });
});
