import * as Phaser from "phaser";
import { TOWN } from "@/app/amble/data/town";
import {
  CAMERA_ZOOM,
  PHASER_HEIGHT_PX,
  PHASER_WIDTH_PX,
} from "@/app/amble/data/constants";
import { TILE_IDS, type TileId } from "@/app/amble/data/tileset";
import {
  INDOOR_COLORS,
  interiorCell,
  interiorPropFor,
  type InteriorCell,
} from "@/app/amble/rendering/interiorArt";
import {
  INTERIOR_BACKDROP,
  INTERIOR_MARGIN,
  interiorCameraBounds,
  interiorZoom,
} from "@/app/amble/rendering/interiorCamera";
import {
  PALETTE,
  paintTile,
} from "@/app/amble/rendering/placeholderArt";
import {
  STATIC_LAYERS,
  type WorldMap,
} from "@/app/amble/rendering/worldModel";
import {
  boot,
  centre,
  TILE,
} from "../../../../test-utils/ambleInteriorScene";

const rooms = Object.values(TOWN.interiors);

const isolated: InteriorCell = {
  north: false,
  east: false,
  south: false,
  west: false,
  occupied: false,
  counter: false,
};

type Fill = {
  color: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

function recordTile(
  tile: TileId,
  outdoors: boolean,
  cell: InteriorCell = isolated,
  col = 0,
  row = 0,
): Fill[] {
  const fills: Fill[] = [];

  const recording = {
    fillStyle: "",
    globalAlpha: 1,

    fillRect(x: number, y: number, width: number, height: number) {
      fills.push({
        color: this.fillStyle,
        x,
        y,
        width,
        height,
      });
    },

    save: jest.fn(),
    restore: jest.fn(),
    beginPath: jest.fn(),
    moveTo: jest.fn(),
    lineTo: jest.fn(),
    stroke: jest.fn(),
  };

  const ctx = recording as unknown as CanvasRenderingContext2D;

  for (const layer of STATIC_LAYERS) {
    paintTile(ctx, tile, layer, col, row, outdoors, true, cell);
  }

  return fills;
}

describe("Indoor surface drawing", () => {
  const outdoorGrass = [
    PALETTE.grass,
    PALETTE.grassLight,
    PALETTE.grassDark,
  ];

  it("still draws grass and grass tufts outdoors", () => {
    // Tufts are sparse and clustered, so look across a block of tiles.
    const colors = [0, 1, 2, 3, 4, 5].flatMap((col) =>
      [0, 1, 2, 3, 4, 5].flatMap((row) =>
        recordTile(TILE_IDS.GRASS, true, isolated, col, row),
      ),
    ).map((fill) => fill.color);

    expect(colors).toEqual(expect.arrayContaining(outdoorGrass));
  });

  it.each([
    TILE_IDS.GRASS,
    TILE_IDS.PARK_PATH,
  ])("never draws outdoor grass or gravel indoors for tile %s", (tile) => {
    for (const cell of [
      isolated,
      { ...isolated, occupied: true },
      { ...isolated, east: true },
      { ...isolated, north: true, west: true },
    ]) {
      const fills = recordTile(tile, false, cell);

      expect(fills.length).toBeGreaterThan(0);

      expect(fills.filter((fill) =>
        outdoorGrass.some((color) => color === fill.color) ||
        fill.color === PALETTE.path,
      )).toEqual([]);

      expect(fills.filter((fill) =>
        fill.width === TILE && fill.height === TILE,
      )).toHaveLength(1);
    }
  });

  it("joins rug borders across adjacent tiles", () => {
    const west = recordTile(
      TILE_IDS.GRASS,
      false,
      { ...isolated, east: true },
    );

    const east = recordTile(
      TILE_IDS.GRASS,
      false,
      { ...isolated, west: true },
    );

    expect(west).toContainEqual({
      color: INDOOR_COLORS.rugDark,
      x: 0,
      y: 0,
      width: 2,
      height: 32,
    });

    expect(west).not.toContainEqual({
      color: INDOOR_COLORS.rugDark,
      x: 30,
      y: 0,
      width: 2,
      height: 32,
    });

    expect(east).not.toContainEqual({
      color: INDOOR_COLORS.rugDark,
      x: 0,
      y: 0,
      width: 2,
      height: 32,
    });

    expect(east).toContainEqual({
      color: INDOOR_COLORS.rugDark,
      x: 30,
      y: 0,
      width: 2,
      height: 32,
    });
  });

  it("reads neighbours across the eight-tile chunk boundary", () => {
    const room = rooms[0];

    const ground = Array.from(
      { length: 3 },
      () => Array<number>(10).fill(TILE_IDS.SIDEWALK),
    );

    ground[1][7] = TILE_IDS.GRASS;
    ground[1][8] = TILE_IDS.GRASS;

    const map: WorldMap = {
      ...room,
      width: 10,
      height: 3,
      layers: {
        ground,
        collision: ground.map(() =>
          Array<0 | 1>(10).fill(0),
        ),
      },
    };

    expect(interiorCell(map, 7, 1, false).east).toBe(true);
    expect(interiorCell(map, 8, 1, false).west).toBe(true);
    expect(interiorCell(map, 7, 1, false).west).toBe(false);
    expect(interiorCell(map, 8, 1, false).east).toBe(false);
  });

  it("uses slate instead of station markings on indoor platform tiles", () => {
    const fills = recordTile(TILE_IDS.TRAIN_PLATFORM, false);

    expect(fills).toContainEqual({
      color: INDOOR_COLORS.slate,
      x: 0,
      y: 0,
      width: 32,
      height: 32,
    });

    expect(fills.some((fill) =>
      fill.color === PALETTE.gold &&
      fill.width === TILE &&
      fill.height === 3,
    )).toBe(false);
  });

  it("uses desk plaques for signs on counters", () => {
    expect(interiorPropFor(
      "sign",
      TILE_IDS.FENCE,
      { ...isolated, counter: true, occupied: true },
      123,
    )).toBe("plaque");

    expect(interiorPropFor(
      "sign",
      TILE_IDS.BUILDING_MUNICIPAL,
      { ...isolated, occupied: true },
      123,
    )).toBe("notice");
  });

  it("chooses generic props deterministically without changing positions", () => {
    const cell = { ...isolated, occupied: true };

    expect(interiorPropFor(
      "marker", TILE_IDS.SIDEWALK, cell, 42,
    )).toBe("book");

    expect(interiorPropFor(
      "venue", TILE_IDS.SIDEWALK, cell, 43,
    )).toBe("leaflets");

    expect(interiorPropFor(
      "marker", TILE_IDS.GRASS, cell, 43,
    )).toBe("planter");

    expect(interiorPropFor(
      "marker", TILE_IDS.TRAIN_PLATFORM, cell, 43,
    )).toBe("inscription");
  });

  for (const room of rooms) {
    it(`paints ${room.id} without outdoor grass fills`, () => {
      const world = boot({ interiorMapId: room.id });

      try {
        const fills = world.backgroundPaint();

        expect(fills.length).toBeGreaterThan(0);

        expect(fills.filter((fill) =>
          outdoorGrass.some((color) => color === fill.color),
        )).toEqual([]);

        const ground = fills.filter((fill) =>
          fill.width === TILE && fill.height === TILE,
        );

        expect(ground).toHaveLength(room.width * room.height);
        const positions = new Set(ground.map(({ x, y }) => `${x},${y}`));
        expect(positions.size).toBe(room.width * room.height);
        for (let row = 0; row < room.height; row += 1) {
          for (let col = 0; col < room.width; col += 1) {
            expect(positions.has(`${col * TILE},${row * TILE}`)).toBe(true);
          }
        }
      } finally {
        world.shutdown();
      }
    });
  }
});

describe("Interior camera framing", () => {
  it("centres a small room on both axes", () => {
    const room = {
      x: 0,
      y: 0,
      width: 320,
      height: 224,
    };

    const bounds = interiorCameraBounds(
      room,
      PHASER_WIDTH_PX,
      PHASER_HEIGHT_PX,
      CAMERA_ZOOM,
    );

    expect(bounds).toEqual({
      x: -80,
      y: -48,
      width: 480,
      height: 320,
    });

    expect(bounds.x + bounds.width / 2).toBe(room.width / 2);
    expect(bounds.y + bounds.height / 2).toBe(room.height / 2);
  });

  it("leaves room around an exit on a viewport-height room", () => {
    const room = {
      x: 0,
      y: 0,
      width: 13 * TILE,
      height: 10 * TILE,
    };

    const zoom = interiorZoom(
      room,
      PHASER_WIDTH_PX,
      PHASER_HEIGHT_PX,
      CAMERA_ZOOM,
    );

    const bounds = interiorCameraBounds(
      room,
      PHASER_WIDTH_PX,
      PHASER_HEIGHT_PX,
      zoom,
    );

    expect(zoom).toBeLessThan(CAMERA_ZOOM);
    expect(bounds.x + bounds.width / 2).toBeCloseTo(room.width / 2);
    expect(bounds.y + bounds.height / 2).toBeCloseTo(room.height / 2);
    expect(bounds.y).toBeCloseTo(-INTERIOR_MARGIN);

    expect(bounds.y + bounds.height - room.height)
      .toBeCloseTo(INTERIOR_MARGIN);
  });

  it("preserves walking zoom and a safety margin for large rooms", () => {
    const room = {
      x: 0,
      y: 0,
      width: 800,
      height: 640,
    };

    const zoom = interiorZoom(room, 960, 640, CAMERA_ZOOM);
    const bounds = interiorCameraBounds(room, 960, 640, zoom);

    expect(zoom).toBe(CAMERA_ZOOM);
    expect(bounds.x).toBe(-INTERIOR_MARGIN);
    expect(bounds.y).toBe(-INTERIOR_MARGIN);
    expect(bounds.width).toBe(room.width + INTERIOR_MARGIN * 2);
    expect(bounds.height).toBe(room.height + INTERIOR_MARGIN * 2);
  });

  it("uses the dark backdrop and centres a real small room", () => {
    const room = rooms.find((candidate) =>
      candidate.cameraBounds.width <= PHASER_WIDTH_PX / CAMERA_ZOOM &&
      candidate.cameraBounds.height <= PHASER_HEIGHT_PX / CAMERA_ZOOM,
    );

    expect(room).toBeDefined();

    const world = boot({ interiorMapId: room!.id });

    try {
      const { camera } = world;
      const view = camera.worldView;

      expect(camera.setBackgroundColor)
        .toHaveBeenCalledWith(INTERIOR_BACKDROP);

      expect(view.x + view.width / 2).toBeCloseTo(
        room!.cameraBounds.x + room!.cameraBounds.width / 2,
      );

      expect(view.y + view.height / 2).toBeCloseTo(
        room!.cameraBounds.y + room!.cameraBounds.height / 2,
      );
    } finally {
      world.shutdown();
    }
  });

  it("reframes after zoom changes and removes its listener on shutdown", () => {
    const world = boot({ interiorMapId: rooms[0].id });

    try {
      const { camera, scene } = world;

      camera.setBounds.mockClear();
      camera.setZoom(0.2);

      scene.events.emit(Phaser.Scenes.Events.POST_UPDATE);

      expect(camera.setBounds).toHaveBeenCalledTimes(1);

      const view = camera.worldView;

      expect(view.x + view.width / 2)
        .toBeCloseTo(rooms[0].cameraBounds.width / 2);

      expect(view.y + view.height / 2)
        .toBeCloseTo(rooms[0].cameraBounds.height / 2);

      scene.events.emit(Phaser.Scenes.Events.POST_UPDATE);

      expect(camera.setBounds).toHaveBeenCalledTimes(1);

      world.shutdown();
      camera.setZoom(1);
      scene.events.emit(Phaser.Scenes.Events.POST_UPDATE);

      expect(camera.setBounds).toHaveBeenCalledTimes(1);
    } finally {
      world.shutdown();
    }
  });
});

describe("Interior exit visibility", () => {
  const groundFloors = rooms.filter((room) =>
    !room.staircases.some((stair) =>
      stair.tileX === room.exitTile.tileX &&
      stair.tileY === room.exitTile.tileY,
    ),
  );

  it("has at least one exterior exit to exercise", () => {
    expect(groundFloors.length).toBeGreaterThan(0);
  });

  for (const room of groundFloors) {
    it(`keeps the exit label, player and highlight inside ${room.id}`, () => {
      const world = boot({ interiorMapId: room.id });

      try {
        const view = world.camera.worldView;
        const right = view.x + view.width;
        const bottom = view.y + view.height;

        const labels = world.texts.filter((text) => text.text === "exit");

        expect(labels).toHaveLength(1);

        const label = labels[0];

        expect(label.visible).toBe(true);
        expect(label.x - label.width / 2).toBeGreaterThan(view.x);
        expect(label.x + label.width / 2).toBeLessThan(right);
        expect(label.y - label.height).toBeGreaterThan(view.y);
        expect(label.y).toBeLessThan(bottom);

        const player = world.avatar();

        expect(player.x).toBe(centre(room.exitTile.tileX));
        expect(player.y).toBe(centre(room.exitTile.tileY));

        expect(player.x - 12.8).toBeGreaterThan(view.x);
        expect(player.x + 12.8).toBeLessThan(right);
        expect(player.y - 16).toBeGreaterThan(view.y);
        expect(player.y + 16).toBeLessThan(bottom);

        const selection = world.graphics.find((graphic) =>
          graphic.strokeRoundedRect.mock.calls.some(
            ([x, y, width, height]) =>
              x === player.x - 15 &&
              y === player.y - 15 &&
              width === 30 &&
              height === 30,
          ),
        );

        expect(selection).toBeDefined();

        // Include half of the three-pixel outer stroke.
        expect(player.x - 16.5).toBeGreaterThan(view.x);
        expect(player.x + 16.5).toBeLessThan(right);
        expect(player.y - 16.5).toBeGreaterThan(view.y);
        expect(player.y + 16.5).toBeLessThan(bottom);

        const fills = world.backgroundPaint();

        // Door recess and mat remain separate visible elements.
        expect(fills).toContainEqual({
          color: INDOOR_COLORS.ink,
          x: player.x - 11,
          y: player.y - 11,
          width: 22,
          height: 22,
        });

        expect(fills).toContainEqual({
          color: INDOOR_COLORS.ink,
          x: player.x - 11,
          y: player.y + 5,
          width: 22,
          height: 10,
        });

        expect(fills).toContainEqual({
          color: INDOOR_COLORS.rug,
          x: player.x - 10,
          y: player.y + 6,
          width: 20,
          height: 8,
        });

        // Check the final visible background at the recess and mat,
        // including any later object fills that might obscure either.
        const visibleColor = (x: number, y: number) =>
          [...fills].reverse().find((fill) =>
            x >= fill.x && x < fill.x + fill.width &&
            y >= fill.y && y < fill.y + fill.height,
          )?.color;

        expect(visibleColor(player.x, player.y))
          .toBe(INDOOR_COLORS.slateDark);
        expect(visibleColor(player.x, player.y + 10))
          .toBe(INDOOR_COLORS.rug);
      } finally {
        world.shutdown();
      }
    });
  }
});
