jest.mock("@/app/amble/data/town", () =>
  jest.requireActual("@/app/amble/data/town"),
);

jest.mock("@/app/amble/character/composeAvatar", () => ({
  composeAvatarSheetToCanvas: jest.fn(),
  composeAvatarToCanvas: jest.fn(),
}));

import * as Phaser from "phaser";
import type { EntityAnchor } from "@/app/amble/data/schema";
import { TILE_IDS as T } from "@/app/amble/data/tileset";
import { TOWN } from "@/app/amble/data/town";
import {
  ART_DENSITY,
  createWorldRenderer,
  LayeredWorld,
} from "@/app/amble/rendering/layeredWorld";
import {
  DEPTH,
  OBJECTS,
  characterDepth,
  type Placement,
  type WorldPlan,
} from "@/app/amble/rendering/worldModel";
import { PALETTE as P } from "@/app/amble/rendering/placeholderArt";
import { DIRECTORY } from "@/app/amble/systems/places";
import {
  centre,
  fixture,
  outdoorHarness,
  tile,
  type Display,
  type OutdoorHarness,
} from "../../../test-utils/ambleOutdoorScene";

let world: OutdoorHarness;

const artPx = (value: number) => Math.round(value * ART_DENSITY);

function logicalArgs(args: number[]): number[] {
  return args.map((value) => Math.round(value / ART_DENSITY));
}

beforeEach(() => {
  world = outdoorHarness();
});

afterEach(() => {
  world.dispose();
  jest.restoreAllMocks();
});

function build(plan: Omit<WorldPlan, "renderer">) {
  const renderer = new LayeredWorld(world.scene, {
    renderer: "layered",
    ...plan,
  });
  renderer.build();
  return renderer;
}

function chunk(side: "back" | "front", x: number, y: number) {
  const image = world.images.find((item) =>
    item.texture.includes(`-${side}-`) &&
    item.x === x &&
    item.y === y,
  );

  if (!image) throw new Error(`Missing ${side} chunk at ${x},${y}`);
  return image;
}

function insideView(label: Display, expectedScale = 1) {
  const view = world.camera.worldView;
  expect(label.visible).toBe(true);
  expect(label.originX).toBe(0.5);
  expect(label.originY).toBe(1);
  expect(label.scaleX).toBeCloseTo(expectedScale);
  expect(label.scaleY).toBeCloseTo(expectedScale);
  expect(label.scaleX).toBeGreaterThan(0);
  expect(label.scaleX).toBeLessThanOrEqual(1);

  const halfWidth = label.width * label.scaleX / 2;
  const height = label.height * label.scaleY;

  expect(label.x - halfWidth).toBeGreaterThanOrEqual(view.x);
  expect(label.x + halfWidth).toBeLessThanOrEqual(view.x + view.width);
  expect(label.y - height).toBeGreaterThanOrEqual(view.y);
  expect(label.y).toBeLessThanOrEqual(view.y + view.height);
}

describe("Outdoor chunk composition", () => {
  it("keeps one texture pixel per art pixel, so chunk textures stay chunk-sized", () => {
    // A larger density multiplies texture memory by its square: 6.25 made
    // the town take over 30 s to upload and over a gigabyte of textures.
    expect(ART_DENSITY).toBe(1);
  });

  it("repeats edge pixels on full and partial chunks to avoid zoom seams", () => {
    const renderer = createWorldRenderer(world.scene, fixture(9, 10));
    expect(renderer.layered).toBe(true);
    expect(world.images).toHaveLength(4);

    const sizes: [number, number, number, number][] = [
      [0, 0, 256, 256],
      [256, 0, 32, 256],
      [0, 256, 256, 64],
      [256, 256, 32, 64],
    ];

    for (const [x, y, w, h] of sizes) {
      const image = chunk("back", x, y);
      const texture = world.imageTexture(image);
      const aw = artPx(w);
      const ah = artPx(h);

      expect(image).toMatchObject({
        originX: 0,
        originY: 0,
        depth: DEPTH.ground,
      });
      expect(texture.source.width).toBe(aw + 1);
      expect(texture.source.height).toBe(ah + 1);
      expect(image.width).toBeCloseTo(w + 1 / ART_DENSITY);
      expect(image.height).toBeCloseTo(h + 1 / ART_DENSITY);
      expect(texture.ctx.imageSmoothingEnabled).toBe(false);
      expect(texture.stack).toHaveLength(0);
      expect(texture.ctx.globalAlpha).toBe(1);
      expect(texture.refresh).toHaveBeenCalledTimes(1);
      expect(texture.setFilter).toHaveBeenCalledWith(
        Phaser.Textures.FilterMode.NEAREST,
      );

      expect(texture.copies.map((copy) => copy.args)).toEqual([
        [aw - 1, 0, 1, ah, aw, 0, 1, ah],
        [0, ah - 1, aw + 1, 1, 0, ah, aw + 1, 1],
      ]);

      expect(texture.copies.every((copy) => copy.source === texture.source))
        .toBe(true);

      const bases = texture.paint.filter((p) =>
        p.kind === "rect" && p.alpha === 1 &&
        p.args[2] === artPx(32) && p.args[3] === artPx(32),
      );
      expect(bases).toHaveLength((w / 32) * (h / 32));
    }
  });

  it("draws ground before details, trunks behind people and leaves above them", () => {
    const map = fixture(16, 10);
    const objects: Placement[] = [
      { kind: "flowers", position: tile(2, 2) },
      { kind: "tree", position: tile(7, 4) },
    ];

    const renderer = build({ map, objects, residents: [] });
    const back = world.imageTexture(chunk("back", 0, 0)).paint;
    const front = world.imageTexture(chunk("front", 0, 0)).paint;

    const groundEnd = back.map((p) => p.color).lastIndexOf(P.grass);
    const flower = back.findIndex((p) => p.color === P.coral);
    const trunk = back.findIndex((p) => {
      const [, , width, height] = logicalArgs(p.args);
      return p.color === P.ink && width === 14 && height === 37;
    });

    expect(groundEnd).toBe(63);
    expect(flower).toBeGreaterThan(groundEnd);
    expect(trunk).toBeGreaterThan(flower);
    expect(back.some((p) => p.color === P.leafDark)).toBe(false);
    expect(front.some((p) => p.color === P.leafDark)).toBe(true);
    expect(front.some((p) => p.color === P.woodDark)).toBe(false);

    const adjacent = world.imageTexture(chunk("front", 256, 0));
    const crossing = adjacent.paint.filter((p) =>
      p.kind === "rect" && p.color === P.leafDark &&
      p.args[0] < 0 && p.args[0] + p.args[2] > 0,
    );
    expect(crossing.length).toBeGreaterThan(0);
    expect(crossing.every((p) => p.alpha === 1)).toBe(true);
    expect(adjacent.stack).toHaveLength(0);
    expect(adjacent.ctx.globalAlpha).toBe(1);
    expect(adjacent.ctx.imageSmoothingEnabled).toBe(false);

    expect(world.images.filter((image) => image.texture.includes("-front-")))
      .toHaveLength(2);

    const player = world.add.image(240, 144, "fixture-player");
    renderer.attachPlayer(player as unknown as Phaser.GameObjects.Image);

    expect(chunk("back", 0, 0).depth).toBeLessThan(player.depth);
    expect(player.depth).toBeLessThan(chunk("front", 0, 0).depth);
  });

  it("allocates foreground for rails, both carriages and stacked buildings", () => {
    const map = fixture(40, 8);
    map.layers.ground[0][0] = T.TRAIN_TRACK;
    map.layers.ground[0][8] = T.TRAIN;
    map.layers.ground[0][16] = T.TRAIN_BLUE;
    map.layers.ground[0][24] = T.BUILDING_RESIDENTIAL;
    map.layers.ground[1][24] = T.BUILDING_MUNICIPAL;
    map.layers.ground[0][32] = T.BUILDING_COMMERCIAL;

    const renderer = createWorldRenderer(world.scene, map);
    expect(renderer.layered).toBe(true);

    const fronts = world.images.filter((image) =>
      image.texture.includes("-front-"),
    );

    expect(fronts.map((image) => image.x)).toEqual([0, 256, 512, 768]);
    expect(fronts.every((image) => image.depth === DEPTH.canopy)).toBe(true);

    const colors = (x: number) =>
      world.imageTexture(chunk("front", x, 0)).paint.map((p) => p.color);

    expect(colors(0)).toContain(P.woodDark);
    expect(colors(0)).toContain(P.ink);
    expect(colors(256)).toContain(P.paving);
    expect(colors(256)).not.toContain(P.waterDark);
    expect(colors(512)).toContain(P.waterDark);
    expect(colors(768)).toContain(P.roof);

    const wall = world.imageTexture(chunk("back", 1024, 0)).paint;
    expect(wall.filter((p) => p.color === P.waterLight)
      .map((p) => logicalArgs(p.args))).toContainEqual([7, 10, 18, 12]);
  });

  it("keeps an occupied doorway uncovered across a chunk boundary", () => {
    const map = fixture(8, 10, [{
      id: "building-cafe",
      type: "building",
      position: tile(2, 7),
      interiorMapId: "demo-cafe-interior",
    }]);

    for (const y of [7, 8]) {
      for (const x of [2, 3]) {
        map.layers.ground[y][x] = T.BUILDING_COMMERCIAL;
      }
    }

    const renderer = createWorldRenderer(world.scene, map);
    expect(renderer.layered).toBe(true);

    const roof = world.imageTexture(chunk("front", 0, 0)).paint
      .filter((p) => p.color === P.roof);

    expect(roof.map((p) => logicalArgs(p.args))).toEqual([[96, 224, 32, 32]]);

    const background = world.imageTexture(chunk("back", 0, 0)).paint;
    expect(background.filter((p) => p.color === P.gold)
      .map((p) => logicalArgs(p.args))).toContainEqual([85, 240, 3, 3]);

    const south = world.imageTexture(chunk("back", 0, 256)).paint;
    expect(south.filter((p) => p.color === P.waterLight)
      .map((p) => logicalArgs(p.args))).toContainEqual([71, 10, 18, 12]);
  });

  it("composites train bodies after translucent tracks in the same chunk", () => {
    const map = fixture(4, 2);
    map.layers.ground[0] = [T.TRAIN_BLUE, T.TRAIN_TRACK, T.TRAIN, T.GRASS];

    createWorldRenderer(world.scene, map);
    const texture = world.imageTexture(chunk("front", 0, 0));
    const { paint } = texture;
    const railEnd = paint.map((p) => p.alpha).lastIndexOf(0.55);
    const carriage = paint.findIndex((p) =>
      p.color === P.paving && p.alpha === 1 &&
      p.args[2] === artPx(32) && p.args[3] === artPx(32),
    );

    expect(railEnd).toBeGreaterThan(0);
    expect(carriage).toBeGreaterThan(railEnd);
    expect(paint.slice(0, railEnd + 1).every((p) => p.alpha === 0.55))
      .toBe(true);
    expect(paint[carriage].alpha).toBe(1);
    expect(logicalArgs(paint[carriage].args)).toEqual([0, 0, 32, 32]);
    expect(texture.ctx.globalAlpha).toBe(1);
    expect(texture.ctx.imageSmoothingEnabled).toBe(false);
    expect(texture.stack).toHaveLength(0);
  });

  it("releases partial textures and paints usable legacy art after allocation failure", () => {
    const map = fixture(9, 2, [{
      id: "building-cafe",
      type: "building",
      position: tile(1, 1),
      interiorMapId: "demo-cafe-interior",
    }]);

    const allocate = world.textures.createCanvas.getMockImplementation()!;
    world.textures.createCanvas
      .mockImplementationOnce(allocate)
      .mockReturnValueOnce(null);

    const renderer = createWorldRenderer(world.scene, map);
    expect(renderer.layered).toBe(false);
    expect(world.store.size).toBe(0);
    expect(world.textures.remove).toHaveBeenCalledTimes(1);
    expect(world.images[0].destroy).toHaveBeenCalledTimes(1);
    expect(world.layer(0).operations).toHaveLength(18);
    expect(world.texts[0].text).toBe("Café");

    expect(world.events.listenerCount(Phaser.Scenes.Events.POST_UPDATE)).toBe(0);
    renderer.createPlayer(50, 60);
    expect(world.avatar()).toMatchObject({ x: 50, y: 60, depth: 23 });
    expect(world.events.listenerCount(Phaser.Scenes.Events.POST_UPDATE)).toBe(1);
    world.shutdown();
    expect(world.events.listenerCount(Phaser.Scenes.Events.POST_UPDATE)).toBe(0);
  });

  it("uses the legacy renderer directly for maps with authored decoration", () => {
    const map = fixture(2, 2);
    map.layers.decoration = [[0, 1], [1, 0]];

    const renderer = createWorldRenderer(world.scene, map);
    expect(renderer.layered).toBe(false);
    expect(world.textures.createCanvas).not.toHaveBeenCalled();
    expect(world.layer(0).operations).toHaveLength(4);

    renderer.createPlayer(16, 48);
    expect(world.avatar()).toMatchObject({ x: 16, y: 48, depth: 23 });
  });
});

describe("Outdoor labels and camera visibility", () => {
  it("moves overlapping plaques clear of both sides of the fountain", () => {
    const entities: EntityAnchor[] = [
      {
        id: "building-cafe",
        type: "building",
        position: tile(5, 5),
        interiorMapId: "demo-cafe-interior",
      },
      { id: "newsstand", type: "object", position: tile(5, 7) },
      { id: "garden-bed", type: "object", position: tile(1, 5) },
    ];

    const map = fixture(12, 10, entities);
    const objects: Placement[] = [
      { kind: "fountain", position: tile(5, 5) },
      { kind: "venue", position: tile(5, 7), entityId: "newsstand" },
    ];

    build({ map, objects, residents: [] });
    world.postUpdate();

    const [door, south, west] = world.texts;

    expect(door.text).toBe("Café");
    expect(door.y).toBe(124);
    expect(door.y).toBeLessThan(centre(5) - OBJECTS.fountain.anchor.y);
    expect(south.y - south.height).toBe(centre(7) + 20);
    expect(south.y - south.height).toBeGreaterThan(224);

    // The unplaced venue uses its ordinary offset and misses the fountain.
    expect(west.x).toBe(48);
    expect(west.y).toBe(centre(5) - 19);

    for (const label of world.texts) {
      expect(label.depth).toBe(DEPTH.labels);
      insideView(label);
    }
  });

  it.each([
    [360, 640],
    [960, 640],
  ])("keeps the approached café plaque inside a %i × %i view", (w, h) => {
    world.dispose();
    world = outdoorHarness(w, h);
    world.boot({ returnSpawnX: 880, returnSpawnY: 400 });

    const plaque = world.texts.find((label) => label.text === "Café")!;
    expect(plaque).toBeDefined();
    expect(plaque).toMatchObject({
      x: 880,
      y: 343,
      depth: DEPTH.labels,
      style: { backgroundColor: "#293b38" },
    });
    insideView(plaque);

    const player = world.avatar();
    expect(player.x - 12.8).toBeGreaterThan(world.camera.worldView.x);
    expect(player.x + 12.8).toBeLessThan(
      world.camera.worldView.x + world.camera.worldView.width,
    );
    expect(player.depth).toBeLessThan(plaque.depth);
  });

  it("repositions a plaque when the camera moves after POST_UPDATE", () => {
    const map = fixture(12, 10, [{
      id: "building-cafe",
      type: "building",
      position: tile(5, 5),
      interiorMapId: "demo-cafe-interior",
    }]);

    build({ map, objects: [], residents: [] });

    const view = world.camera.worldView;
    Object.assign(view, { x: 100, y: 100, width: 160, height: 160 });
    world.postUpdate();

    const [label] = world.texts;
    expect(label.text).toBe("Café");
    expect(label.x).toBe(centre(5));
    expect(label.y).toBe(centre(5) - 25);
    insideView(label);

    // Camera follow can settle after the scene has finished updating.
    world.events.emit(Phaser.Scenes.Events.POST_UPDATE);
    view.x = 170.25;
    world.preRender();

    expect(label.x - label.width / 2).toBeCloseTo(174.25);
    expect(label.y).toBe(centre(5) - 25);
    insideView(label);

    // Fractional movement stays inside the same chunk culling bucket.
    view.x = 170.75;
    world.preRender();

    expect(label.x - label.width / 2).toBeCloseTo(174.75);
    insideView(label);

    // The original anchor determines when the plaque disappears.
    view.x = centre(5) + 16;
    world.preRender();
    expect(label.visible).toBe(false);

    view.x = 100;
    world.preRender();
    expect(label.x).toBe(centre(5));
    expect(label.y).toBe(centre(5) - 25);
    insideView(label);
  });

  it("moves a plaque below its anchor when the top edge blocks it", () => {
    const map = fixture(12, 10, [{
      id: "building-cafe",
      type: "building",
      position: tile(5, 5),
      interiorMapId: "demo-cafe-interior",
    }]);

    build({ map, objects: [], residents: [] });
    Object.assign(world.camera.worldView, {
      x: 100,
      y: 160,
      width: 160,
      height: 120,
    });
    world.postUpdate();

    const [label] = world.texts;
    expect(label.x).toBe(centre(5));
    expect(label.y - label.height).toBe(centre(5) + 20);
    insideView(label);

    world.camera.worldView.y = 100;
    world.preRender();

    expect(label.y).toBe(centre(5) - 25);
    insideView(label);
  });

  it("scales a plaque uniformly in a narrow view and restores its natural size", () => {
    const map = fixture(12, 10, [{
      id: "building-cafe",
      type: "building",
      position: tile(5, 5),
      interiorMapId: "demo-cafe-interior",
    }]);

    build({ map, objects: [], residents: [] });
    const view = world.camera.worldView;

    Object.assign(view, { x: 100, y: 100, width: 160, height: 160 });
    world.postUpdate();

    const [label] = world.texts;
    const naturalWidth = label.width;
    const naturalHeight = label.height;

    expect(naturalWidth).toBe(32);
    expect(naturalHeight).toBe(14);
    insideView(label);

    Object.assign(view, {
      x: centre(5) - 12,
      width: 24,
    });
    world.preRender();

    insideView(label, 0.5);
    expect(label.width).toBe(naturalWidth);
    expect(label.height).toBe(naturalHeight);
    expect(label.x).toBe(centre(5));
    expect(label.x - label.width * label.scaleX / 2).toBe(view.x + 4);
    expect(label.x + label.width * label.scaleX / 2)
      .toBe(view.x + view.width - 4);

    Object.assign(view, { x: 100, width: 160 });
    world.preRender();

    insideView(label);
    expect(label.scaleX).toBe(1);
    expect(label.scaleY).toBe(1);
    expect(label.x).toBe(centre(5));
    expect(label.y).toBe(centre(5) - 25);
  });

  it("culls far labels, residents and chunks on a phone and restores them on desktop", () => {
    const map = fixture(32, 24, [
      { id: "newsstand", type: "object", position: tile(12, 5) },
      { id: "walker", type: "npc", position: tile(12, 5) },
    ]);

    const renderer = createWorldRenderer(world.scene, map);
    expect(renderer.layered).toBe(true);

    const player = renderer.createPlayer(80, 80);
    const resident = world.images.find((image) =>
      image.texture.includes("-resident-"),
    )!;

    const label = world.texts[0];
    const paper = DIRECTORY.find((entry) => entry.venue.entityId === "newsstand")!;
    expect(label.text).toBe(paper.mode.name);

    Object.assign(world.camera.worldView, {
      x: 0,
      y: 0,
      width: 180,
      height: 320,
    });
    world.postUpdate();

    expect(resident.visible).toBe(false);
    expect(label.visible).toBe(false);
    expect(chunk("back", 256, 0).visible).toBe(false);
    expect(chunk("back", 0, 0).visible).toBe(true);

    world.camera.worldView.width = 480;
    world.postUpdate();

    expect(resident.visible).toBe(true);
    insideView(label);
    expect(chunk("back", 256, 0).visible).toBe(true);

    Object.assign(world.camera.worldView, {
      x: 720,
      y: 500,
      width: 180,
      height: 200,
    });
    world.postUpdate();

    expect(label.visible).toBe(false);
    expect(resident.visible).toBe(false);
    expect(chunk("back", 0, 0).visible).toBe(false);

    // The scene owns its player even when surrounding chunks are culled.
    expect(player.visible).toBe(true);
  });

  it("uses feet to reorder a walking player around a resident in a stationary view", () => {
    const map = fixture(10, 10, [
      { id: "fixture-reader", type: "npc", position: tile(4, 4) },
    ]);

    const renderer = createWorldRenderer(world.scene, map);
    const player = renderer.createPlayer(144, 120);
    const resident = world.images.find((image) =>
      image.texture.includes("-resident-"),
    )!;

    expect(resident).toMatchObject({ width: 25.6, height: 32 });

    const readerPaint = world.imageTexture(resident).paint;
    expect(readerPaint).toContainEqual({
      kind: "rect",
      color: "#f4dfa9",
      alpha: 1,
      args: [9, 22, 3, 6],
    });
    expect(readerPaint).toContainEqual({
      kind: "rect",
      color: "#fff4d2",
      alpha: 1,
      args: [20, 22, 3, 6],
    });
    expect(readerPaint).toContainEqual({
      kind: "rect",
      color: "#805748",
      alpha: 1,
      args: [15, 25, 2, 5],
    });

    expect(player.depth).toBeLessThan(resident.depth);

    player.setPosition(144, 144);
    world.postUpdate();
    expect(player.depth).toBe(resident.depth);

    player.setPosition(144, 144.25);
    world.postUpdate();
    expect(player.depth).toBeGreaterThan(resident.depth);
    expect(player.depth).toBe(characterDepth(158.65, 320));
    expect(player.depth).toBeLessThan(DEPTH.canopy);

    world.camera.worldView.width = 0;
    player.setPosition(144, 100);
    world.postUpdate();
    expect(player.depth).toBeLessThan(resident.depth);
    expect(resident.visible).toBe(true);
  });

  it("reuses identical resident art while retaining separate positions", () => {
    const residents: EntityAnchor[] = [
      { id: "fixture-reader", type: "npc", position: tile(1, 2) },
      { id: "fixture-reader", type: "npc", position: tile(3, 4) },
    ];

    build({ map: fixture(6, 6), objects: [], residents });
    const actors = world.images.filter((image) =>
      image.texture.includes("-resident-"),
    );

    expect(actors).toHaveLength(2);
    expect(actors[0].texture).toBe(actors[1].texture);
    expect(actors[0]).toMatchObject({ x: 48, y: 80 });
    expect(actors[1]).toMatchObject({ x: 112, y: 144 });
    expect(actors[0].depth).toBeLessThan(actors[1].depth);
    expect(world.imageTexture(actors[0]).refresh).toHaveBeenCalledTimes(1);
  });
});

describe("Outdoor renderer teardown", () => {
  it.each(["shutdown", "destroy"])(
    "frees only owned resources once on %s",
    (event) => {
      const map = fixture(9, 8, [
        { id: "walker", type: "npc", position: tile(2, 2) },
        { id: "newsstand", type: "object", position: tile(4, 4) },
      ]);

      world.textures.createCanvas("external-art", 8, 8);
      const renderer = createWorldRenderer(world.scene, map);
      const player = renderer.createPlayer(50, 50);
      const owned = [...world.store.keys()].filter((key) =>
        key.startsWith("amble-world-"),
      );

      expect(owned).toHaveLength(3);
      // One renderer listener and one player walk listener.
      expect(world.events.listenerCount(Phaser.Scenes.Events.POST_UPDATE))
        .toBe(2);

      const actors = world.images.filter((image) =>
        image.texture.startsWith("amble-world-"),
      );
      const label = world.texts[0];

      world.events.emit(event);
      expect(world.events.listenerCount(Phaser.Scenes.Events.POST_UPDATE))
        .toBe(0);
      world.events.emit(Phaser.Scenes.Events.SHUTDOWN);
      world.events.emit(Phaser.Scenes.Events.DESTROY);

      expect(world.events.listenerCount(Phaser.Scenes.Events.POST_UPDATE))
        .toBe(0);
      expect([...world.store.keys()].sort())
        .toEqual(["amble-player", "external-art"]);

      expect(world.textures.remove.mock.calls.map(([key]) => key).sort())
        .toEqual([...owned].sort());

      for (const actor of actors) {
        expect(actor.destroy).toHaveBeenCalledTimes(1);
      }
      expect(label.destroy).toHaveBeenCalledTimes(1);
      expect(world.avatar().destroy).not.toHaveBeenCalled();

      const depth = player.depth;
      player.setPosition(50, 200);
      world.postUpdate();
      expect(player.depth).toBe(depth);
    },
  );

  it("tolerates resources already released by the scene display list", () => {
    const map = fixture(4, 4, [
      { id: "walker", type: "npc", position: tile(1, 1) },
      { id: "newsstand", type: "object", position: tile(2, 2) },
    ]);
    const renderer = build({
      map,
      objects: [],
      residents: [map.entities[0]],
    });

    const [background, resident] = world.images;
    background.destroy();
    resident.destroy();
    world.texts[0].destroy();
    world.store.delete(background.texture);

    renderer.destroy();
    renderer.destroy();

    expect(background.destroy).toHaveBeenCalledTimes(1);
    expect(resident.destroy).toHaveBeenCalledTimes(1);
    expect(world.texts[0].destroy).toHaveBeenCalledTimes(1);
    expect(world.textures.remove.mock.calls).toEqual([[resident.texture]]);
    expect(world.store.size).toBe(0);
  });
});
