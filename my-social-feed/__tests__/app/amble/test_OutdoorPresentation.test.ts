jest.mock("@/app/amble/data/town", () =>
  jest.requireActual("@/app/amble/data/town"),
);

jest.mock("@/app/amble/character/composeAvatar", () => ({
  composeAvatarSheetToCanvas: jest.fn(),
  composeAvatarToCanvas: jest.fn(),
}));

import * as Phaser from "phaser";
import {
  composeAvatarSheetToCanvas,
  composeAvatarToCanvas,
} from "@/app/amble/character/composeAvatar";
import {
  DEFAULT_HALF,
  PREVIEW_HEIGHT_PX,
  PREVIEW_WIDTH_PX,
} from "@/app/amble/character/constants";
import { INTERACT_HINT_EVENT } from "@/app/amble/data/constants";
import type { Avatar, EntityAnchor } from "@/app/amble/data/schema";
import { TILE_IDS as T } from "@/app/amble/data/tileset";
import { TOWN } from "@/app/amble/data/town";
import { createAvatarTexture } from "@/app/amble/rendering/avatarTexture";
import {
  AVATAR_EVENT,
  DESTINATION_EVENT,
  DIRECTORY,
  LOCATION_EVENT,
  type PlayerLocation,
} from "@/app/amble/systems/places";
import {
  WorldPresentation,
  createPlayer,
  drawAnchors,
  drawGround,
} from "@/app/amble/scenes/worldPresentation";
import {
  captureEvents,
  centre,
  fixture,
  outdoorHarness,
  send,
  tile,
  type OutdoorHarness,
} from "../../../test-utils/ambleOutdoorScene";
import {
  expectAvatarSheetFrames,
} from "../../../test-utils/ambleAvatarSheet";

let world: OutdoorHarness;

beforeEach(() => {
  world = outdoorHarness();
  jest.mocked(composeAvatarSheetToCanvas).mockClear();
  jest.mocked(composeAvatarToCanvas).mockClear();
});

afterEach(() => {
  world.dispose();
  jest.restoreAllMocks();
});

const avatar: Avatar = {
  left: { ...DEFAULT_HALF, clothing: "fixture-coat" },
  right: { ...DEFAULT_HALF, hairstyle: "fixture-hair" },
};

describe("Outdoor player texture", () => {
  it.each([
    undefined,
    "{broken",
    JSON.stringify({ left: {}, right: {} }),
  ])("uses the default avatar for missing or invalid data %s", (stored) => {
    if (stored !== undefined) world.host.dataset.avatar = stored;

    createPlayer(world.scene, 80, 96);

    const player = world.avatar();
    const texture = world.imageTexture(player);

    expect(player).toMatchObject({
      x: 80,
      y: 96,
      width: 25.6,
      height: 32,
      depth: 23,
    });

    expect(world.textures.createCanvas).toHaveBeenCalledWith(
      "amble-player",
      512,
      40,
    );

    expectAvatarSheetFrames(texture);

    expect(composeAvatarSheetToCanvas).toHaveBeenCalledWith(texture.source, {
      left: DEFAULT_HALF,
      right: DEFAULT_HALF,
    });

    expect(composeAvatarToCanvas).not.toHaveBeenCalled();
    expect(texture.refresh).toHaveBeenCalledTimes(1);
    expect(texture.setFilter).toHaveBeenCalledWith(
      Phaser.Textures.FilterMode.NEAREST,
    );
  });

  it("loads the stored outfit and ignores invalid or late avatar events", () => {
    world.host.dataset.avatar = JSON.stringify(avatar);
    createPlayer(world.scene, 24, 32);

    const texture = world.imageTexture(world.avatar());

    expect(composeAvatarSheetToCanvas).toHaveBeenCalledWith(
      texture.source,
      avatar,
    );

    send(AVATAR_EVENT);
    send(AVATAR_EVENT, { avatar: { left: null } });
    expect(texture.refresh).toHaveBeenCalledTimes(1);

    const changed: Avatar = { left: avatar.right, right: avatar.left };
    send(AVATAR_EVENT, { avatar: changed });

    expect(composeAvatarSheetToCanvas).toHaveBeenLastCalledWith(
      texture.source,
      changed,
    );
    expect(texture.refresh).toHaveBeenCalledTimes(2);

    world.shutdown();
    send(AVATAR_EVENT, { avatar });
    expect(texture.refresh).toHaveBeenCalledTimes(2);
  });

  it("repaints a cached player texture instead of allocating a second one", () => {
    const cached = createAvatarTexture(world.scene, "amble-player");
    expect(cached).not.toBeNull();

    createPlayer(world.scene, 10, 20);

    expect(world.textures.createCanvas).toHaveBeenCalledTimes(1);
    expect(world.textures.createCanvas).toHaveBeenCalledWith(
      "amble-player",
      512,
      40,
    );
    expect(world.imageTexture(world.avatar())).toBe(cached);
    expectAvatarSheetFrames(cached!);
    expect(cached!.refresh).toHaveBeenCalledTimes(1);
  });

  it.each(["new", "cached"])(
    "uses one still avatar when a %s texture has no frame API",
    (mode) => {
      const allocate = world.textures.createCanvas.getMockImplementation()!;

      world.textures.createCanvas.mockImplementationOnce((key, w, h) => {
        const texture = allocate(key, w, h);

        if (texture) {
          Reflect.deleteProperty(texture, "add");
        }

        return texture;
      });

      if (mode === "cached") {
        world.textures.createCanvas("amble-player", 512, 40);
      }

      world.host.dataset.avatar = JSON.stringify(avatar);
      const before = world.events.listenerCount(
        Phaser.Scenes.Events.POST_UPDATE,
      );

      createPlayer(world.scene, 80, 96);

      const player = world.avatar();
      const texture = world.imageTexture(player);

      expect(world.textures.createCanvas).toHaveBeenCalledTimes(1);
      expect(world.textures.remove).not.toHaveBeenCalled();
      expect(player).toMatchObject({
        x: 80,
        y: 96,
        width: 25.6,
        height: 32,
        depth: 23,
      });
      expect(player.frame).toBeUndefined();
      expect(texture.source.width).toBe(PREVIEW_WIDTH_PX);
      expect(texture.source.height).toBe(PREVIEW_HEIGHT_PX);
      expect(composeAvatarToCanvas).toHaveBeenCalledWith(
        texture.source,
        avatar,
      );
      expect(composeAvatarSheetToCanvas).not.toHaveBeenCalled();
      expect(texture.refresh).toHaveBeenCalledTimes(1);

      expect(world.events.listenerCount(Phaser.Scenes.Events.POST_UPDATE))
        .toBe(before);
      expect(player.listenerCount(Phaser.GameObjects.Events.DESTROY)).toBe(0);

      player.setPosition(120, 100);
      world.postUpdate(200, 200);
      expect(player.setFrame).not.toHaveBeenCalled();

      send(AVATAR_EVENT, { avatar });
      expect(texture.refresh).toHaveBeenCalledTimes(1);

      const changed: Avatar = { left: avatar.right, right: avatar.left };
      send(AVATAR_EVENT, { avatar: changed });

      expect(composeAvatarToCanvas).toHaveBeenLastCalledWith(
        texture.source,
        changed,
      );
      expect(texture.refresh).toHaveBeenCalledTimes(2);

      world.shutdown();
      send(AVATAR_EVENT, { avatar });
      expect(texture.refresh).toHaveBeenCalledTimes(2);
    },
  );

  it("detaches the walk listener when the image is destroyed", () => {
    const event = Phaser.Scenes.Events.POST_UPDATE;
    const before = world.events.listenerCount(event);

    createPlayer(world.scene, 24, 32);
    const player = world.avatar();

    expect(world.events.listenerCount(event)).toBe(before + 1);
    expect(player.listenerCount(Phaser.GameObjects.Events.DESTROY)).toBe(1);

    player.destroy();

    expect(world.events.listenerCount(event)).toBe(before);
    expect(player.listenerCount(Phaser.GameObjects.Events.DESTROY)).toBe(0);

    world.shutdown();
    expect(world.events.listenerCount(event)).toBe(before);
  });

  it("removes a partially registered sheet and preserves the original error", () => {
    const allocate = world.textures.createCanvas.getMockImplementation()!;
    const failure = new Error("Frame registration failed");

    world.textures.createCanvas.mockImplementationOnce((key, w, h) => {
      const texture = allocate(key, w, h);

      texture?.add.mockImplementationOnce(() => {
        throw failure;
      });

      return texture;
    });

    expect(() => createPlayer(world.scene, 0, 0)).toThrow(failure);
    expect(world.textures.remove).toHaveBeenCalledWith("amble-player");
    expect(world.store.has("amble-player")).toBe(false);
    expect(world.images).toHaveLength(0);
    expect(composeAvatarToCanvas).not.toHaveBeenCalled();
  });

  it("reports an unavailable avatar texture before drawing a broken player", () => {
    world.textures.createCanvas.mockReturnValueOnce(null);
    expect(() => createPlayer(world.scene, 0, 0))
      .toThrow("Unable to create the avatar texture");
    expect(world.images).toHaveLength(0);
    expect(composeAvatarSheetToCanvas).not.toHaveBeenCalled();
    expect(composeAvatarToCanvas).not.toHaveBeenCalled();
  });
});

describe("Legacy outdoor drawing", () => {
  it("keeps the railway above the player and the terrain below it", () => {
    const map = fixture(5, 1);
    map.layers.ground[0] = [
      T.TRAIN_TRACK,
      T.TRAIN_TRACK,
      T.TRAIN,
      T.TRAIN_BLUE,
      T.ROAD,
    ];

    drawGround(world.scene, map);
    createPlayer(world.scene, 48, 16);

    const ground = world.layer(0);
    const tracks = world.layer(25);
    const train = world.layer(27);

    expect(ground.operations.map((op) => op.color)).toEqual([
      0xa7b68a,
      0xa7b68a,
      0x817a6b,
      0x817a6b,
      0x4a4a4a,
    ]);

    expect(tracks.operations.filter((op) => op.kind === "fillRect"))
      .toEqual([
        expect.objectContaining({
          color: 0x3d2b18,
          alpha: 0.55,
          args: [0, 0, 32, 32],
        }),
        expect.objectContaining({
          color: 0x3d2b18,
          alpha: 0.55,
          args: [32, 0, 32, 32],
        }),
      ]);

    const lines = tracks.operations.filter((op) => op.kind === "lineBetween");
    expect(lines).toHaveLength(5);
    expect(lines[0]).toMatchObject({
      color: 0x302923,
      args: [27, 5, 59, 37],
    });

    expect(train.operations.map(({ color, args }) => ({ color, args })))
      .toEqual([
        { color: 0xc0c0c0, args: [64, 0, 32, 32] },
        { color: 0x4a90d0, args: [96, 0, 32, 32] },
      ]);

    expect(ground.depth).toBeLessThan(world.avatar().depth);
    expect(world.avatar().depth).toBeLessThan(tracks.depth);
    expect(tracks.depth).toBeLessThan(train.depth);
  });

  it("draws grass, mortar, boards, paving and ripples at their own cells", () => {
    const map = fixture(8, 1);
    map.layers.ground[0] = [
      T.GRASS,
      T.GRASS,
      T.SIDEWALK,
      T.BUILDING_COMMERCIAL,
      T.BUILDING_RESIDENTIAL,
      T.BUILDING_MUNICIPAL,
      T.WATER,
      T.ROAD,
    ];

    drawGround(world.scene, map);

    const details = world.layer(1).operations;
    const colored = (color: number) =>
      details.filter((op) => op.color === color).map((op) => op.args);

    expect(colored(0x488554)).toEqual([
      [5, 9, 2, 3],
      [8, 7, 2, 4],
    ]);

    expect(colored(0x827d72)).toEqual([[64, 0, 32, 32]]);
    expect(colored(0x592f23)).toHaveLength(8);
    expect(colored(0x592f23)).toContainEqual([104, 0, 104, 8]);
    expect(colored(0x592f23)).toContainEqual([120, 8, 120, 16]);

    expect(colored(0x4d382c)).toEqual([
      [128, 0, 160, 0],
      [128, 8, 160, 8],
      [128, 16, 160, 16],
      [128, 24, 160, 24],
    ]);

    expect(colored(0x645844)).toEqual([
      [160, 0, 32, 16],
      [160, 16, 32, 16],
    ]);

    expect(colored(0xbce9ed)).toEqual([
      [196, 10, 207, 10],
      [210, 23, 219, 23],
    ]);
  });

  it("distinguishes doors, readers, signs, venues and ordinary objects", () => {
    const entities: EntityAnchor[] = [
      {
        id: "building-cafe",
        type: "building",
        position: tile(1, 2),
        interiorMapId: "demo-cafe-interior",
      },
      { id: "reader-at-fountain", type: "npc", position: tile(2, 2) },
      { id: "walker", type: "npc", position: tile(3, 2) },
      { id: "welcome-sign", type: "sign", position: tile(4, 2) },
      { id: "newsstand", type: "object", position: tile(5, 2) },
      { id: "object-box", type: "object", position: tile(6, 2) },
    ];

    drawAnchors(world.scene, fixture(8, 5, entities));
    const drawings = world.layer(8).operations;

    expect(drawings).toContainEqual(expect.objectContaining({
      kind: "fillCircle",
      color: 0xf2ca73,
      args: [54, 87, 1.5],
    }));

    expect(drawings.filter((op) => op.color === 0xfff3ce))
      .toEqual([expect.objectContaining({ args: [73, 80, 14, 6] })]);

    expect(drawings).toContainEqual(expect.objectContaining({
      color: 0xf5e5b9,
      args: [135, 71, 18, 11],
    }));

    expect(drawings).toContainEqual(expect.objectContaining({
      color: 0x66c8a4,
      args: [170, 74, 12, 10, 2],
    }));

    expect(drawings).toContainEqual(expect.objectContaining({
      color: 0xbda0dc,
      args: [202, 74, 12, 10, 2],
    }));

    expect(world.texts).toHaveLength(2);
    expect(world.texts[0]).toMatchObject({
      text: "Café",
      x: 48,
      y: 63,
      depth: 18,
      originX: 0.5,
      originY: 1,
      style: { backgroundColor: "#293b38" },
    });

    const paper = DIRECTORY.find((entry) => entry.venue.entityId === "newsstand")!;
    expect(world.texts[1]).toMatchObject({
      text: paper.mode.name,
      x: 176,
      y: 68,
      style: { backgroundColor: "#12684e" },
    });
  });

  it("shows a separate ground-floor exit but only a down arrow upstairs", () => {
    const main = TOWN.interiors["demo-cafe-interior"];
    const loft = TOWN.interiors["demo-cafe-interior-2f"];

    drawAnchors(world.scene, main);
    expect(world.texts.filter((label) => label.text === "exit"))
      .toHaveLength(1);
    expect(world.texts.find((label) => label.text === "↑"))
      .toMatchObject({ x: 272, y: 130, depth: 17 });

    const previous = world.texts.length;
    drawAnchors(world.scene, loft);
    const upstairs = world.texts.slice(previous);

    expect(upstairs.some((label) => label.text === "exit")).toBe(false);
    expect(upstairs.find((label) => label.text === "↓"))
      .toMatchObject({ x: 272, y: 130 });
  });
});

describe("Location, interaction outlines and walking directions", () => {
  function location(x: number, y: number): PlayerLocation {
    return {
      mapId: TOWN.map.id,
      position: tile(x, y),
      outside: tile(x, y),
    };
  }

  it("only announces changed locations and redraws changed targets", () => {
    const locations = captureEvents<PlayerLocation>(LOCATION_EVENT);
    const hints = captureEvents<{
      entityId: string | null;
      label: string | null;
    }>(INTERACT_HINT_EVENT);

    try {
      const presentation = new WorldPresentation(world.scene, TOWN.map);
      const here = location(16, 12);
      const target = {
        id: "welcome-sign",
        position: tile(17, 12),
        label: "E · Read the welcome sign",
      };

      presentation.update(here, target);
      presentation.update(here, { ...target });

      const selection = world.layer(33);
      expect(locations.details).toEqual([here]);
      expect(hints.details).toEqual([
        { entityId: target.id, label: target.label },
      ]);
      expect(selection.clears).toBe(1);
      expect(selection.operations).toEqual([
        expect.objectContaining({
          color: 0x25382f,
          width: 3,
          args: [545, 385, 30, 30, 4],
        }),
        expect.objectContaining({
          color: 0xffe177,
          width: 1.5,
          args: [545, 385, 30, 30, 4],
        }),
      ]);

      presentation.update(here, { ...target, position: tile(18, 12) });
      expect(selection.operations[0].args).toEqual([577, 385, 30, 30, 4]);
      expect(hints.details).toHaveLength(2);

      presentation.update(here, { ...target, label: "Read again" });
      expect(hints.details[2]).toEqual({
        entityId: target.id,
        label: "Read again",
      });

      presentation.update(location(15, 12), null);
      expect(locations.details).toHaveLength(2);
      expect(selection.operations).toEqual([]);
      expect(hints.details[3]).toEqual({ entityId: null, label: null });

      world.shutdown();
      expect(hints.details[4]).toEqual({ entityId: null, label: null });
    } finally {
      locations.remove();
      hints.remove();
    }
  });

  const directions: [number, number, string, number, number][] = [
    [13, 12, "→", 24, 0],
    [15, 12, "←", -24, 0],
    [14, 11, "↓", 0, 24],
    [14, 13, "↑", 0, -24],
  ];

  it.each(directions)(
    "points toward the newsstand from %i,%i using %s",
    (x, y, arrow, dx, dy) => {
      world.host.dataset.destination = "newsstand";
      const presentation = new WorldPresentation(world.scene, TOWN.map);
      presentation.update(location(x, y), null);

      expect(world.texts[0]).toMatchObject({
        text: arrow,
        visible: true,
        x: centre(x) + dx,
        y: centre(y) + dy,
        depth: 34,
      });

      expect(world.layer(31).operations).toEqual([
        expect.objectContaining({
          color: 0x0e5a44,
          args: [445, 381, 38, 38, 5],
        }),
        expect.objectContaining({
          color: 0xa3ffcd,
          args: [446, 382, 36, 36, 5],
        }),
      ]);

      presentation.update(location(14, 12), null);
      expect(world.texts[0].visible).toBe(false);
      expect(world.layer(31).operations).toHaveLength(2);
    },
  );

  it("replaces, clears and stops listening for directory selections", () => {
    const presentation = new WorldPresentation(world.scene, TOWN.map);
    const here = location(27, 12);
    const route = world.layer(31);

    presentation.update(here, null);
    expect(route.operations).toEqual([]);
    expect(world.texts[0].visible).toBe(false);

    send(DESTINATION_EVENT, { entityId: "town-radio" });
    presentation.update(here, null);

    expect(route.operations[0].args).toEqual([861, 349, 38, 38, 5]);
    expect(world.texts[0]).toMatchObject({
      text: "↑",
      visible: true,
      x: 880,
      y: 376,
    });

    const clears = route.clears;
    presentation.update(here, null);
    expect(route.clears).toBe(clears);

    send(DESTINATION_EVENT, { entityId: "missing" });
    presentation.update(here, null);
    expect(route.operations).toEqual([]);
    expect(world.texts[0].visible).toBe(false);

    send(DESTINATION_EVENT, { entityId: "newsstand" });
    presentation.update(here, null);
    expect(world.texts[0].visible).toBe(true);

    send(DESTINATION_EVENT, { entityId: null });
    presentation.update(here, null);
    expect(route.operations).toEqual([]);

    world.shutdown();
    send(DESTINATION_EVENT, { entityId: "town-radio" });
    presentation.update(location(26, 12), null);
    expect(route.operations).toEqual([]);
    expect(world.texts[0].visible).toBe(false);
  });

  it("keeps the goal ring but hides misleading arrows for unreachable goals", () => {
    const map = fixture(20, 16);
    map.id = TOWN.map.id;

    for (const row of map.layers.collision) row[10] = 1;

    world.host.dataset.destination = "newsstand";
    const presentation = new WorldPresentation(world.scene, map);
    presentation.update(location(8, 12), null);

    expect(world.layer(31).operations[0].args)
      .toEqual([445, 381, 38, 38, 5]);
    expect(world.texts[0].visible).toBe(false);

    presentation.update({ ...location(8, 12), mapId: "missing-room" }, null);
    expect(world.layer(31).operations).toEqual([]);
    expect(world.texts[0].visible).toBe(false);
  });
});
