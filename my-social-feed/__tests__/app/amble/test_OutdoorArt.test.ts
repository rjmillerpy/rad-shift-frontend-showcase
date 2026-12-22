jest.mock("@/app/amble/data/town", () =>
  jest.requireActual("@/app/amble/data/town"),
);

import { TILE_IDS as T, type TileId } from "@/app/amble/data/tileset";
import {
  PALETTE as P,
  paintObject,
  paintResident,
  paintTile,
} from "@/app/amble/rendering/placeholderArt";
import type {
  ObjectKind,
  StaticLayer,
} from "@/app/amble/rendering/worldModel";
import {
  recordingContext,
  type Paint,
} from "../../../test-utils/ambleOutdoorScene";

function rect(color: string, ...args: number[]): Paint {
  return { kind: "rect", color, alpha: 1, args };
}

function surface(
  id: TileId,
  layer: StaticLayer,
  col = 0,
  row = 0,
  exposed = true,
) {
  const recording = recordingContext();
  paintTile(recording.ctx, id, layer, col, row, true, exposed);
  return recording;
}

function object(kind: ObjectKind, front = false) {
  const recording = recordingContext();
  paintObject(recording.ctx, kind, front);
  return recording.paint;
}

describe("Outdoor ground and surface details", () => {
  const bases: [TileId, string][] = [
    [T.GRASS, P.grass],
    [T.SIDEWALK, P.paving],
    [T.ROAD, P.road],
    [T.CROSSWALK, P.road],
    [T.BUILDING_COMMERCIAL, P.brick],
    [T.BUILDING_RESIDENTIAL, P.woodLight],
    [T.BUILDING_MUNICIPAL, P.stone],
    [T.PARK_PATH, P.path],
    [T.WATER, P.water],
    [T.FENCE, P.wood],
    [T.TRAIN_PLATFORM, P.roadLight],
    [T.TRAIN_TRACK, P.grass],
    [T.TRAIN, P.grass],
    [T.TRAIN_BLUE, P.grass],
  ];

  it.each(bases)("gives tile %i one opaque base in %s", (id, color) => {
    expect(surface(id, "ground").paint).toEqual([
      rect(color, 0, 0, 32, 32),
    ]);
  });

  it("paints sparse, deterministic grass clusters over unchanged grass", () => {
    const densities = new Set<number>();
    let total = 0;

    for (let row = 0; row < 24; row += 1) {
      for (let col = 0; col < 24; col += 1) {
        const paint = surface(T.GRASS, "detail", col, row).paint;
        expect(surface(T.GRASS, "detail", col, row).paint).toEqual(paint);
        expect(surface(T.GRASS, "ground", col, row).paint)
          .toEqual([rect(P.grass, 0, 0, 32, 32)]);

        const tufts = paint.filter((p) => p.color === P.grassLight);
        densities.add(tufts.length);
        total += tufts.length;
        if (paint.length === 0) continue;

        expect(tufts.length).toBeGreaterThanOrEqual(2);
        expect(paint.some((p) => p.color === P.grassDark)).toBe(true);
        expect(paint.every(({ args: [x, y, w, h] }) =>
          x >= 0 && y >= 0 && x + w <= 32 && y + h <= 32,
        )).toBe(true);
        const xs = tufts.map((p) => p.args[0]);
        const ys = tufts.map((p) => p.args[1]);
        expect(Math.max(...xs) - Math.min(...xs)).toBeLessThanOrEqual(7);
        expect(Math.max(...ys) - Math.min(...ys)).toBeLessThanOrEqual(9);
      }
    }

    expect(densities).toEqual(new Set([0, 2, 3]));
    expect(total / (24 * 24)).toBeGreaterThan(0.8);
    expect(total / (24 * 24)).toBeLessThan(1.2);
  });

  it("never repeats a visible grass cluster within a 3 × 3 block", () => {
    for (let row = -3; row < 12; row += 1) {
      for (let col = -3; col < 12; col += 1) {
        const patterns = new Set<string>();
        for (let y = row; y < row + 3; y += 1) {
          for (let x = col; x < col + 3; x += 1) {
            const paint = surface(T.GRASS, "detail", x, y).paint;
            if (paint.length === 0) continue;
            const pattern = JSON.stringify(paint);
            expect(patterns.has(pattern)).toBe(false);
            patterns.add(pattern);
          }
        }
      }
    }
  });

  it("draws sidewalk seams, occasional chips and road wear", () => {
    const chipped = surface(T.SIDEWALK, "detail").paint;
    const intact = surface(T.SIDEWALK, "detail", 1).paint;

    expect(chipped).toContainEqual(rect(P.seam, 6, 23, 3, 1));
    expect(intact).not.toContainEqual(rect(P.seam, 6, 23, 3, 1));
    for (const y of [0, 16]) {
      expect(intact).toContainEqual(rect(P.seam, 0, y, 32, 1));
      expect(intact).toContainEqual(rect(P.stoneLight, 0, y + 1, 32, 1));
      for (const x of [0, 16]) {
        expect(intact).toContainEqual(rect(P.seam, x, y, 1, 16));
        expect(intact).toContainEqual(rect(P.stoneLight, x + 1, y + 1, 1, 15));
      }
    }

    const wear = surface(T.ROAD, "detail").paint;
    expect(wear.some((p) => p.color === P.roadLight)).toBe(true);
    expect(wear.some((p) => p.color === P.roadDark)).toBe(true);
    expect(surface(T.ROAD, "detail", 2).paint).not.toEqual(wear);

    const edge = recordingContext();
    paintTile(edge.ctx, T.ROAD, "detail", 0, 0, true, true, {
      north: true, east: false, south: false, west: true,
      occupied: false, counter: false,
    });
    expect(edge.paint).toContainEqual(rect(P.roadDark, 31, 0, 1, 32));
    expect(edge.paint).toContainEqual(rect(P.roadDark, 0, 31, 32, 1));
    expect(edge.paint).not.toContainEqual(rect(P.roadDark, 0, 0, 32, 1));
    expect(edge.paint).not.toContainEqual(rect(P.roadDark, 0, 0, 1, 32));
  });

  it("marks four equally spaced pedestrian stripes over road asphalt", () => {
    const paint = surface(T.CROSSWALK, "detail").paint;
    expect(paint.filter((p) => p.color === P.stoneLight)).toEqual(
      [2, 10, 18, 26].map((x) => rect(P.stoneLight, x, 2, 4, 28)),
    );
  });

  it("keeps gravel, ripples, fence boards and platform warnings distinct", () => {
    expect(surface(T.PARK_PATH, "detail", 1).paint).toEqual([
      rect(P.stoneDark, 6, 9, 3, 2),
      rect(P.stoneLight, 17, 21, 5, 1),
    ]);

    expect(surface(T.WATER, "detail", 1).paint).toEqual([
      rect(P.waterLight, 7, 8, 10, 2),
      rect(P.waterLight, 19, 22, 8, 1),
      rect(P.waterDark, 7, 25, 6, 1),
    ]);

    const fence = surface(T.FENCE, "detail").paint;
    for (const x of [3, 11, 19, 27]) {
      expect(fence).toContainEqual(rect(P.woodDark, x, 6, 1, 25));
      expect(fence).toContainEqual(rect(P.woodLight, x + 1, 6, 1, 25));
    }
    expect(fence).toContainEqual(rect(P.ink, 0, 31, 32, 1));

    const platform = surface(T.TRAIN_PLATFORM, "detail").paint;
    expect(platform[platform.length - 1]).toEqual(
      rect(P.gold, 0, 26, 32, 3),
    );
  });

  const walls: [TileId, string, boolean][] = [
    [T.BUILDING_COMMERCIAL, P.brickDark, true],
    [T.BUILDING_MUNICIPAL, P.stoneDark, true],
    [T.BUILDING_RESIDENTIAL, P.woodDark, false],
  ];

  it.each(walls)(
    "puts windows on exposed walls and roofs on sheltered tile %i",
    (id, dark, masonry) => {
      const wall = surface(id, "detail").paint;
      const hidden = surface(id, "detail", 0, 0, false).paint;
      const roof = surface(id, "canopy", 0, 0, false).paint;

      expect(hidden.filter((p) => p.color === dark && p.args[2] === 32)).toEqual(
        [0, 8, 16, 24].map((y) => rect(dark, 0, y, 32, 1)),
      );

      for (const y of [0, 8, 16, 24]) {
        const joint = y % 16 === 0 ? 4 : 12;
        if (masonry) {
          expect(hidden).toContainEqual(rect(dark, joint, y, 1, 8));
          expect(hidden).toContainEqual(rect(dark, joint + 16, y, 1, 8));
        } else {
          expect(hidden).toContainEqual(rect(P.wood, 0, y + 1, 32, 1));
        }
        expect(roof).toContainEqual(rect(P.roofDark, 0, y, 32, 1));
        expect(roof).toContainEqual(rect(P.roofLight, 0, y + 1, 32, 1));
        expect(roof).toContainEqual(rect(P.roofDark, joint, y + 1, 1, 7));
      }

      expect(wall).toContainEqual(rect(P.waterLight, 7, 10, 18, 12));
      expect(wall).toContainEqual(rect(P.stoneLight, 5, 24, 22, 2));
      expect(hidden.some((p) => p.color === P.waterLight)).toBe(false);

      expect(roof[0]).toEqual(rect(P.roof, 0, 0, 32, 32));
      expect(surface(id, "canopy").paint).toEqual([]);

      for (const layer of ["detail", "canopy"] as const) {
        const edge = recordingContext();
        paintTile(edge.ctx, id, layer, 0, 0, true, false, {
          north: false, east: true, south: false, west: false,
          occupied: false, counter: false,
        });
        expect(edge.paint).toContainEqual(rect(P.ink, 0, 0, 32, 1));
        expect(edge.paint).toContainEqual(rect(P.ink, 0, 0, 1, 32));
        expect(edge.paint).not.toContainEqual(rect(P.ink, 31, 0, 1, 32));
        if (layer === "canopy") {
          expect(edge.paint).toContainEqual(rect(P.ink, 0, 31, 32, 1));
        }
      }
    },
  );

  it("does not cover non-building tiles with a neighbouring roof", () => {
    expect(surface(T.GRASS, "canopy", 0, 0, false).paint).toEqual([]);
    expect(surface(T.WATER, "train").paint).toEqual([]);
  });
});

describe("Elevated railway", () => {
  it("lays translucent rails and sleepers without leaking opacity", () => {
    const { ctx, paint, stack } = surface(T.TRAIN_TRACK, "canopy");

    const atRow = (color: string, y: number) =>
      paint.filter((p) => p.color === color && p.args[1] === y)
        .map((p) => p.args);

    expect(atRow(P.ink, 16)).toEqual([
      [4, 16, 5, 1],
      [24, 16, 5, 1],
    ]);
    expect(atRow(P.paving, 16)).toEqual([
      [5, 16, 2, 1],
      [25, 16, 2, 1],
    ]);
    expect(atRow(P.woodDark, 16)).toEqual([
      [0, 16, 4, 1],
      [16, 16, 4, 1],
    ]);
    expect(paint.every((p) => p.kind === "rect")).toBe(true);
    expect(paint.every(({ args: [x, y, w, h] }) =>
      x >= 0 && x + w <= 32 && y >= 0 && y + h <= 32,
    )).toBe(true);
    expect(paint.every((p) => p.alpha === 0.55)).toBe(true);
    expect(ctx.globalAlpha).toBe(1);
    expect(stack).toHaveLength(0);

    paintTile(ctx, T.GRASS, "ground", 0, 0, true, true);
    expect(paint[paint.length - 1]).toEqual(rect(P.grass, 0, 0, 32, 32));
  });

  it("puts the blue stripe and windows above the silver carriage", () => {
    const silver = surface(T.TRAIN, "train").paint;
    const blue = surface(T.TRAIN_BLUE, "train").paint;

    expect(silver).toEqual([
      rect(P.paving, 0, 0, 32, 32),
      rect(P.ink, 0, 0, 32, 1),
      rect(P.stoneLight, 0, 1, 32, 3),
      rect(P.roadDark, 0, 28, 32, 3),
      rect(P.ink, 0, 31, 32, 1),
    ]);

    expect(blue.slice(0, silver.length)).toEqual(silver);
    expect(blue[silver.length]).toEqual(rect(P.waterDark, 0, 7, 32, 18));
    const windows = blue.slice(silver.length + 1);
    for (const x of [4, 18]) {
      expect(windows).toContainEqual(rect(P.ink, x, 9, 10, 10));
      expect(windows).toContainEqual(rect(P.roofDark, x + 1, 10, 8, 8));
      expect(windows).toContainEqual(rect(P.waterLight, x + 1, 10, 8, 2));
    }

    for (const id of [T.TRAIN, T.TRAIN_BLUE, T.TRAIN_TRACK]) {
      expect(surface(id, "detail").paint).toEqual([]);
    }
    expect(surface(T.TRAIN_TRACK, "train").paint).toEqual([]);
    expect(surface(T.TRAIN_BLUE, "canopy").paint).toEqual([]);
  });
});

describe("Outdoor objects and residents", () => {
  it("separates the shadow and trunk from the overhead leaves", () => {
    const trunk = object("tree");
    const leaves = object("tree", true);

    const shadow = trunk.filter((p) => p.color === P.shadow);
    expect(shadow).toHaveLength(14);
    expect(shadow.every((p) => p.kind === "rect" && p.alpha === 0.22))
      .toBe(true);
    expect(shadow[0].args).toEqual([25, 62, 18, 1]);
    expect(trunk).toContainEqual(rect(P.ink, 25, 33, 14, 37));
    expect(trunk).toContainEqual(rect(P.wood, 26, 34, 12, 35));
    expect(trunk.some((p) => p.color === P.leaf)).toBe(false);

    for (const color of [P.ink, P.leafDark, P.leaf, P.leafLight]) {
      expect(leaves.some((p) => p.color === color)).toBe(true);
    }
    expect(leaves.every((p) => p.alpha === 1)).toBe(true);
    expect(leaves.filter((p) => p.color === P.leafLight)).toHaveLength(8);
    expect(leaves.some((p) => p.color === P.wood)).toBe(false);
    expect(leaves).toContainEqual(rect(P.leafLight, 23, 8, 10, 3));
  });

  it("paints the fountain pool behind its pedestal and two water jets", () => {
    const paint = object("fountain");
    const pool = paint.findIndex((p) => p.color === P.water);
    const column = paint.findIndex((p) =>
      p.color === P.stoneLight && p.args[0] === 43 && p.args[1] === 31,
    );

    expect(pool).toBeGreaterThan(0);
    expect(column).toBeGreaterThan(pool);
    const jets = paint.slice(column + 1).filter((p) => p.color === P.foam);
    for (const side of [-1, 1]) {
      expect(jets).toContainEqual(rect(P.foam, 47 + side * 17, 43, 2, 8));
      expect(jets).toContainEqual(rect(P.foam, 46 + side * 17, 50, 5, 2));
      expect(jets).toContainEqual(rect(P.foam, 47 + side * 5, 27, 2, 2));
    }
    expect(jets).toContainEqual(rect(P.foam, 47, 12, 2, 12));
  });

  const features: [ObjectKind, string, number[]][] = [
    ["bench", P.woodLight, [3, 22, 26, 2]],
    ["lamp", P.gold, [9, 11, 14, 11]],
    ["door", P.gold, [21, 24, 3, 3]],
    ["sign", P.cream, [7, 8, 18, 10]],
    ["table", P.cream, [11, 8, 8, 6]],
    ["inlay", P.roof, [14, 14, 4, 4]],
    ["marker", P.purple, [7, 8, 18, 14]],
    ["venue", P.mint, [7, 8, 18, 14]],
  ];

  it.each(features)("draws the distinctive feature of %s", (kind, color, args) => {
    const paint = object(kind);
    expect(paint).toContainEqual(rect(color, ...args));
    expect(paint.every((p) =>
      p.alpha === (p.color === P.shadow ? 0.22 : 1),
    )).toBe(true);
  });

  it("places gold centres over both colours of flower", () => {
    const flowers = object("flowers");
    expect(flowers.filter((p) => p.color === P.coral)).toHaveLength(4);
    expect(flowers.filter((p) => p.color === P.cream)).toHaveLength(4);
    expect(flowers.filter((p) => p.color === P.gold)).toHaveLength(4);

    for (const [x, y] of [[7, 12], [16, 20], [24, 9], [9, 23]]) {
      const petals = x % 2 ? P.coral : P.cream;
      const petal = flowers.findIndex((p) =>
        p.color === petals && p.args[0] === x - 2 && p.args[1] === y - 1,
      );
      const center = flowers.findIndex((p) =>
        p.color === P.gold && p.args[0] === x && p.args[1] === y - 1,
      );
      expect(petal).toBeGreaterThanOrEqual(0);
      expect(center).toBeGreaterThan(petal);
      expect(flowers[center]).toEqual(rect(P.gold, x, y - 1, 2, 2));
    }
  });

  it("gives a reader lowered eyes, bent arms and fingers over the pages", () => {
    const reader = recordingContext();
    const walker = recordingContext();

    paintResident(reader.ctx, 0, true);
    paintResident(walker.ctx, 1, false);

    for (const recording of [reader, walker]) {
      const shadow = recording.paint.filter((p) => p.color === P.shadow);
      expect(shadow).toHaveLength(4);
      expect(shadow.every((p) => p.kind === "rect" && p.alpha === 0.22))
        .toBe(true);
      expect(shadow.map((p) => p.args[1])).toEqual([35, 36, 37, 38]);
      expect(recording.stack).toHaveLength(0);
      expect(recording.paint).toContainEqual(
        rect("#302b35", 8, 35, 7, 3),
      );
      expect(recording.paint).toContainEqual(
        rect("#302b35", 16, 35, 7, 3),
      );
      expect(recording.ctx.globalAlpha).toBe(1);
    }

    expect(walker.paint).toContainEqual(rect("#fff9eb", 11, 10, 1, 1));
    expect(reader.paint).toContainEqual(rect("#fff9eb", 11, 11, 1, 1));
    expect(walker.paint).toContainEqual(rect("#f5c6a0", 6, 27, 2, 2));
    expect(reader.paint).not.toContainEqual(rect("#f5c6a0", 6, 27, 2, 2));

    expect(reader.paint).toContainEqual(rect("#493429", 12, 2, 4, 2));
    expect(walker.paint).not.toContainEqual(rect("#493429", 12, 2, 4, 2));

    const indexOfRect = (color: string, ...args: number[]) =>
      reader.paint.findIndex((p) =>
        p.kind === "rect" &&
        p.alpha === 1 &&
        p.color === color &&
        p.args.length === args.length &&
        p.args.every((value, index) => value === args[index]),
      );

    const leftElbow = indexOfRect("#282739", 6, 24, 6, 6);
    const rightElbow = indexOfRect("#282739", 20, 24, 6, 6);
    const leftPage = indexOfRect("#f4dfa9", 9, 22, 3, 6);
    const rightPage = indexOfRect("#fff4d2", 20, 22, 3, 6);
    const fold = indexOfRect("#805748", 15, 25, 2, 5);
    const leftFinger = indexOfRect("#f5c6a0", 9, 26, 1, 2);
    const rightFinger = indexOfRect("#f5c6a0", 22, 26, 1, 2);

    expect(leftElbow).toBeGreaterThan(0);
    expect(rightElbow).toBeGreaterThan(0);
    expect(leftPage).toBeGreaterThan(leftElbow);
    expect(rightPage).toBeGreaterThan(rightElbow);
    expect(fold).toBeGreaterThan(leftPage);
    expect(fold).toBeGreaterThan(rightPage);
    expect(leftFinger).toBeGreaterThan(fold);
    expect(rightFinger).toBeGreaterThan(fold);

    expect(reader.paint).toContainEqual(rect("#593342", 15, 25, 2, 7));
    expect(reader.paint).toContainEqual(rect("#914850", 9, 28, 3, 1));
    expect(reader.paint).toContainEqual(rect("#914850", 20, 28, 3, 1));

    expect(reader.paint.filter((p) => p.color === "#957957")).toEqual([
      rect("#957957", 10, 24, 3, 1),
      rect("#957957", 11, 26, 2, 1),
      rect("#957957", 19, 24, 3, 1),
      rect("#957957", 19, 26, 2, 1),
    ]);

    for (const color of [
      "#f4dfa9",
      "#fff4d2",
      "#805748",
      "#593342",
      "#914850",
      "#957957",
    ]) {
      expect(walker.paint.some((p) => p.color === color)).toBe(false);
    }
  });
});
