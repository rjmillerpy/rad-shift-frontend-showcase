jest.mock("@/app/amble/data/town", () =>
  jest.requireActual("@/app/amble/data/town"),
);

import { TILE_IDS as T } from "@/app/amble/data/tileset";
import type { EntityAnchor } from "@/app/amble/data/schema";
import { characterDepth } from "@/app/amble/rendering/worldModel";
import { RoamingNpcSystem } from "@/app/amble/systems/roamingNpcs";
import {
  fixture,
  outdoorHarness,
  randomSequence,
  tile,
  type OutdoorHarness,
} from "../../../test-utils/ambleOutdoorScene";
import {
  expectAvatarSheetFrames,
  supportAvatarSheets,
} from "../../../test-utils/ambleAvatarSheet";

const clear = () => false;

let world: OutdoorHarness;
let residents: RoamingNpcSystem;

beforeEach(() => {
  world = outdoorHarness();
});

afterEach(() => {
  residents?.destroyAll();
  world.dispose();
  jest.restoreAllMocks();
});

describe("Walking residents", () => {
  it("walks south at the authored speed and moves its interaction and collision area", () => {
    supportAvatarSheets(world);

    // Edge visitor, no street preference, north edge, halfway across.
    randomSequence([0.8, 0.9, 0, 0.5, 0.1, 0, 0.5]);

    residents = new RoamingNpcSystem(world.scene, fixture(), {
      maxRoamers: 1,
      layered: true,
    });

    residents.update(0, clear);
    const actor = world.images[0];
    expect(actor).toMatchObject({ x: 160, y: 48, visible: true });
    // The same size as the player and the residents who stand still.
    expect(actor).toMatchObject({ width: 25.6, height: 32 });
    expect(actor.depth).toBe(characterDepth(62.4, 320));

    expect(residents.getInteractableEntities()).toEqual([{
      id: "roamer-0",
      contentId: "wanderer",
      type: "npc",
      position: tile(5, 1),
    }]);

    expect(residents.isBlockedByRoamer(175, 63, 8)).toBe(true);
    expect(residents.isBlockedByRoamer(176, 48, 8)).toBe(false);
    expect(residents.isBlockedByRoamer(160, 64, 8)).toBe(false);

    residents.update(1000, clear);

    expect(actor).toMatchObject({ x: 160, y: 76 });
    expect(actor.depth).toBe(characterDepth(90.4, 320));
    expect(residents.isBlockedByRoamer(160, 48, 8)).toBe(false);
    expect(residents.isBlockedByRoamer(160, 76, 8)).toBe(true);
    expect(residents.getInteractableEntities()[0].position).toEqual(tile(5, 2));
    expect(residents.count()).toBe(1);
  });

  it("limits arrivals to the spawn interval and shares art for matching coats", () => {
    supportAvatarSheets(world);

    randomSequence([], 0.5);
    residents = new RoamingNpcSystem(
      world.scene,
      fixture(20, 20, [], T.ROAD),
      { maxRoamers: 2, layered: true },
    );

    residents.update(0, clear);
    residents.update(199, clear);
    expect(residents.count()).toBe(1);

    residents.update(1, clear);
    expect(residents.count()).toBe(2);
    expect(world.images).toHaveLength(2);
    expect(world.images[0].texture).toBe(world.images[1].texture);
    expect(world.textures.createCanvas).toHaveBeenCalledTimes(1);

    const texture = world.imageTexture(world.images[0]);
    expect(texture.source.width).toBe(512);
    expect(texture.source.height).toBe(40);
    expectAvatarSheetFrames(texture);
    expect(texture.ctx.imageSmoothingEnabled).toBe(false);
    expect(texture.refresh).toHaveBeenCalledTimes(1);

    residents.update(200, clear);
    expect(residents.count()).toBe(2);
    expect(world.images).toHaveLength(2);

    residents.destroyAll();
    expect(residents.count()).toBe(0);
    expect(residents.getInteractableEntities()).toEqual([]);
    expect(world.store.size).toBe(0);
    expect(world.textures.remove).toHaveBeenCalledTimes(1);
    for (const image of world.images) {
      expect(image.destroy).toHaveBeenCalledTimes(1);
    }
  });

  it("hides distant sprite work while the resident continues crossing the map", () => {
    supportAvatarSheets(world);

    randomSequence([0.8, 0.9, 0.5, 0.5, 0.1, 0.2, 0.5]);
    const map = fixture(30, 20);
    residents = new RoamingNpcSystem(world.scene, map, {
      maxRoamers: 1,
      layered: true,
    });

    Object.assign(world.camera.worldView, {
      x: 500,
      y: 200,
      width: 180,
      height: 320,
    });

    residents.update(0, clear);
    const actor = world.images[0];

    expect(actor.visible).toBe(false);
    expect(residents.getInteractableEntities()[0].position).toEqual(tile(1, 10));

    residents.update(1000, clear);
    expect(actor.visible).toBe(false);
    expect(residents.getInteractableEntities()[0].position).toEqual(tile(2, 10));

    world.camera.worldView.x = 76;
    residents.update(0, clear);
    expect(actor).toMatchObject({ visible: true, x: 76, y: 320 });

    world.camera.worldView.y = 500;
    residents.update(0, clear);
    expect(actor.visible).toBe(false);

    world.camera.worldView.width = 0;
    residents.update(0, clear);
    expect(actor.visible).toBe(true);

    world.camera.worldView.width = 180;
    world.camera.worldView.height = 0;
    residents.update(0, clear);
    expect(actor.visible).toBe(true);
  });

  it("pauses when boxed in, then walks again after the direction hold expires", () => {
    // Non-purposeful park walker moving east, with a three-second hold.
    randomSequence([0.25, 0, 0, 0, 0, 0], 0);
    world.textures.createCanvas.mockReturnValue(null);

    residents = new RoamingNpcSystem(world.scene, fixture(), {
      maxRoamers: 1,
      parkBounds: { minCol: 4, maxCol: 4, minRow: 4, maxRow: 4 },
    });

    residents.update(0, clear);
    const actor = world.rectangles[0];
    expect(actor).toMatchObject({ x: 144, y: 144, depth: 20 });

    residents.update(100, () => true);
    expect(actor).toMatchObject({ x: 144, y: 144 });

    residents.update(1000, clear);
    expect(actor).toMatchObject({ x: 144, y: 144 });

    residents.update(1900, clear);
    expect(actor).toMatchObject({ x: 144, y: 144 });

    residents.update(100, clear);
    expect(actor.x).toBeCloseTo(141.2);
    expect(actor.y).toBe(144);
  });

  it("turns into the only open direction when the next step is blocked", () => {
    randomSequence([0.25, 0, 0, 0, 0, 0], 0.5);
    world.textures.createCanvas.mockReturnValue(null);
    residents = new RoamingNpcSystem(world.scene, fixture(), {
      maxRoamers: 1,
      parkBounds: { minCol: 4, maxCol: 4, minRow: 4, maxRow: 4 },
    });

    residents.update(0, clear);
    const actor = world.rectangles[0];

    residents.update(100, (x, y) => !(x === 144 && y > 144));
    expect(actor).toMatchObject({ x: 144, y: 144 });

    residents.update(500, clear);
    expect(actor).toMatchObject({ x: 144, y: 158 });
  });

  it("keeps walking straight on a street after a non-purposeful hold expires", () => {
    randomSequence([0.25, 0, 0, 0, 0, 0], 0);
    world.textures.createCanvas.mockReturnValue(null);
    residents = new RoamingNpcSystem(
      world.scene,
      fixture(20, 10, [], T.SIDEWALK),
      {
        maxRoamers: 1,
        parkBounds: { minCol: 4, maxCol: 4, minRow: 4, maxRow: 4 },
      },
    );

    residents.update(0, clear);
    residents.update(3000, clear);

    expect(world.rectangles[0]).toMatchObject({ x: 228, y: 144 });
    expect(residents.getInteractableEntities()[0].position).toEqual(tile(7, 4));
  });

  it("removes a persistently trapped resident after seven blocked steps", () => {
    randomSequence([0.8, 0.9, 0.5, 0.5, 0.1, 0.2, 0.5]);
    world.textures.createCanvas.mockReturnValue(null);
    residents = new RoamingNpcSystem(world.scene, fixture(), {
      maxRoamers: 1,
    });

    residents.update(0, clear);
    const actor = world.rectangles[0];

    for (let i = 0; i < 6; i += 1) residents.update(10, () => true);

    expect(residents.count()).toBe(1);
    expect(actor.destroy).not.toHaveBeenCalled();

    residents.update(10, () => true);
    expect(actor.destroy).toHaveBeenCalledTimes(1);
    expect(residents.count()).toBe(0);
    expect(residents.isBlockedByRoamer(48, 160, 8)).toBe(false);
  });
});

describe("Residents visiting buildings", () => {
  const door: EntityAnchor = {
    id: "building-fixture",
    type: "building",
    position: tile(5, 5),
    interiorMapId: "fixture-room",
  };

  it("walks toward a door, disappears inside and comes out after the delay", () => {
    supportAvatarSheets(world);

    // The visitor starts three tiles west of the door. The seventh
    // random value selects the minimum three-second indoor visit.
    randomSequence([0, 0, 0, 0, 0.25, 0, 0], 0.5);

    residents = new RoamingNpcSystem(world.scene, fixture(12, 12, [door]), {
      maxRoamers: 1,
      layered: true,
    });

    residents.update(0, clear);

    const entering = world.images[0];
    expect(entering).toMatchObject({ x: 80, y: 176 });
    expect(residents.getInteractableEntities()[0].position).toEqual(tile(2, 5));

    residents.update(1000, clear);
    expect(entering).toMatchObject({ x: 108, y: 176 });

    // Allow the visitor's step but suppress unrelated replacement spawns.
    residents.update(1500, (x, y) => !(x === 150 && y === 176));
    expect(entering.destroy).toHaveBeenCalledTimes(1);
    expect(residents.count()).toBe(0);
    expect(residents.getInteractableEntities()).toEqual([]);

    residents.update(2800, () => true);
    expect(residents.count()).toBe(0);
    expect(world.images).toHaveLength(1);

    // Only the door and the tile south of it are available on exit.
    residents.update(200, (x, y) =>
      !(x === 176 && (y === 176 || y === 208)),
    );

    expect(residents.count()).toBe(1);
    expect(world.images).toHaveLength(2);

    const leaving = world.images[1];
    expect(leaving).toMatchObject({ x: 176, y: 176 });
    expect(leaving.texture).toBe(entering.texture);
    expect(world.textures.createCanvas).toHaveBeenCalledTimes(1);

    residents.update(500, clear);
    expect(leaving).toMatchObject({ x: 176, y: 190 });
    expect(leaving.depth).toBe(characterDepth(204.4, 384));
  });

  it.each([
    [0, 80, 176, 94, 176],
    [0.25, 272, 176, 258, 176],
    [0.5, 176, 80, 176, 94],
    [0.75, 176, 272, 176, 258],
  ])(
    "steers a visitor from direction roll %s toward the entrance",
    (roll, x, y, nextX, nextY) => {
      randomSequence([0, 0, 0, roll, 0.1, 0.5]);
      world.textures.createCanvas.mockReturnValue(null);
      residents = new RoamingNpcSystem(world.scene, fixture(12, 12, [door]), {
        maxRoamers: 1,
      });

      residents.update(0, clear);
      expect(world.rectangles[0]).toMatchObject({ x, y });

      residents.update(500, clear);
      expect(world.rectangles[0]).toMatchObject({ x: nextX, y: nextY });
      expect(residents.count()).toBe(1);
    },
  );

  it("falls back to a walkable edge when the selected park is blocked", () => {
    randomSequence([0.25], 0.5);
    world.textures.createCanvas.mockReturnValue(null);
    residents = new RoamingNpcSystem(
      world.scene,
      fixture(10, 10, [], T.ROAD),
      {
        maxRoamers: 1,
        parkBounds: { minCol: 4, maxCol: 4, minRow: 4, maxRow: 4 },
      },
    );

    residents.update(0, (x, y) => x === 144 && y === 144);

    expect(world.rectangles).toHaveLength(1);
    expect(world.rectangles[0]).toMatchObject({ x: 48, y: 160 });
  });

  it("does not create a resident on a completely blocked map", () => {
    randomSequence([], 0);
    residents = new RoamingNpcSystem(world.scene, fixture(4, 4, [door]), {
      maxRoamers: 2,
      layered: true,
    });

    residents.update(0, () => true);
    expect(residents.count()).toBe(0);
    expect(world.images).toEqual([]);
    expect(world.rectangles).toEqual([]);
    expect(world.store.size).toBe(0);
  });
});

describe("Residents returning from the edge", () => {
  const edges: [number, number, number, number, number][] = [
    [0, 160, 272, 160, 258],
    [0.25, 160, 48, 160, 62],
    [0.5, 272, 160, 258, 160],
    [0.75, 48, 160, 62, 160],
  ];

  it.each(edges)(
    "returns a purposeful walker at edge roll %s with the same coat and reverse direction",
    (edge, x, y, nextX, nextY) => {
      randomSequence([0.8, 0.9, edge, 0.5, 0, 0.3, 0.5], 0.5);
      world.textures.createCanvas.mockReturnValue(null);
      residents = new RoamingNpcSystem(world.scene, fixture(), {
        maxRoamers: 1,
      });

      residents.update(0, clear);
      const original = world.rectangles[0];

      residents.update(12000, clear);

      expect(original.destroy).toHaveBeenCalledTimes(1);
      expect(world.rectangles).toHaveLength(2);

      const returned = world.rectangles[1];
      expect(returned).toMatchObject({ x, y, color: original.color });
      expect(residents.getInteractableEntities()[0].id).toBe("roamer-1");

      residents.update(500, clear);
      expect(returned).toMatchObject({ x: nextX, y: nextY });
    },
  );

  it("discards a blocked return instead of materialising inside an obstacle", () => {
    randomSequence([0.8, 0.9, 0.5, 0.5, 0, 0.3, 0.5], 0.5);
    world.textures.createCanvas.mockReturnValue(null);
    residents = new RoamingNpcSystem(world.scene, fixture(), {
      maxRoamers: 1,
    });

    residents.update(0, clear);
    residents.update(12000, (x) => x <= 352);

    expect(world.rectangles[0].destroy).toHaveBeenCalledTimes(1);
    expect(world.rectangles).toHaveLength(1);
    expect(residents.count()).toBe(0);
  });
});

describe("Resident rendering failures", () => {
  it("uses a depth-sorted rectangle when a sprite texture cannot be allocated", () => {
    randomSequence([0.8, 0.9, 0, 0.5, 0, 0, 0.5]);
    world.textures.createCanvas.mockReturnValueOnce(null);

    residents = new RoamingNpcSystem(world.scene, fixture(), {
      maxRoamers: 1,
      layered: true,
    });

    residents.update(0, clear);
    expect(world.images).toEqual([]);

    const fallback = world.rectangles[0];
    expect(fallback).toMatchObject({
      x: 160,
      y: 48,
      width: 16,
      height: 16,
      color: 0xff77aa,
      depth: characterDepth(56, 320),
    });

    residents.update(500, clear);
    expect(fallback.y).toBe(62);
    expect(fallback.depth).toBe(characterDepth(70, 320));
  });

  it("removes a partially painted texture before using the fallback", () => {
    supportAvatarSheets(world);

    randomSequence([0.8, 0.9, 0, 0.5, 0, 0, 0.5]);

    const allocate = world.textures.createCanvas.getMockImplementation()!;
    const unavailable = jest.fn(() => {
      throw new Error("Canvas unavailable");
    });

    world.textures.createCanvas.mockImplementationOnce((key, w, h) => {
      const created = allocate(key, w, h);
      if (created) {
        Object.assign(created.source, { getContext: unavailable });
      }
      return created;
    });

    residents = new RoamingNpcSystem(world.scene, fixture(), {
      maxRoamers: 1,
      layered: true,
    });

    residents.update(0, clear);

    expect(unavailable).toHaveBeenCalled();
    expect(world.store.size).toBe(0);
    expect(world.textures.remove).toHaveBeenCalledTimes(1);
    expect(world.images).toHaveLength(0);
    expect(world.rectangles).toHaveLength(1);
    expect(residents.getInteractableEntities()[0].position).toEqual(tile(5, 1));
  });
});
