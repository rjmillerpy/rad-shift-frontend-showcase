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
    [T.BUILDING_RESIDENTIAL, "#aa8063"],
    [T.BUILDING_MUNICIPAL, P.stone],
    [T.PARK_PATH, "#d1ba89"],
    [T.WATER, P.water],
    [T.FENCE, P.wood],
    [T.TRAIN_PLATFORM, "#93999a"],
    [T.TRAIN_TRACK, "#9cae89"],
    [T.TRAIN, "#9cae89"],
    [T.TRAIN_BLUE, "#9cae89"],
  ];

  it.each(bases)("gives tile %i one opaque base in %s", (id, color) => {
    expect(surface(id, "ground").paint).toEqual([
      rect(color, 0, 0, 32, 32),
    ]);
  });

  it("varies grass density without changing the underlying grass", () => {
    const lush = surface(T.GRASS, "detail", 0).paint;
    const sparse = surface(T.GRASS, "detail", 1).paint;
    const bare = surface(T.GRASS, "detail", 3).paint;

    expect(lush).toHaveLength(5);
    expect(lush).toContainEqual(rect(P.grassLight, 21, 23, 4, 2));
    expect(lush).toContainEqual(rect(P.grassDark, 24, 21, 2, 2));
    expect(sparse).toHaveLength(3);
    expect(sparse).toContainEqual(rect(P.grassDark, 4, 18, 2, 3));
    expect(bare).toEqual([]);
    expect(surface(T.GRASS, "ground", 3).paint)
      .toEqual([rect(P.grass, 0, 0, 32, 32)]);
  });

  it("draws sidewalk seams, occasional chips and road wear", () => {
    const chipped = surface(T.SIDEWALK, "detail").paint;
    const intact = surface(T.SIDEWALK, "detail", 1).paint;

    expect(chipped).toContainEqual(rect(P.seam, 6, 23, 3, 1));
    expect(intact).toHaveLength(5);
    expect(intact).toContainEqual(rect(P.seam, 0, 0, 1, 32));
    expect(intact).toContainEqual(rect("#c9c5b6", 0, 15, 32, 1));

    expect(surface(T.ROAD, "detail").paint).toEqual([
      rect(P.roadLight, 4, 7, 3, 1),
      rect("#656c76", 19, 20, 4, 1),
    ]);
    expect(surface(T.ROAD, "detail", 2).paint).toEqual([]);
  });

  it("marks four equally spaced pedestrian stripes over road asphalt", () => {
    expect(surface(T.CROSSWALK, "detail").paint).toEqual(
      [2, 10, 18, 26].map((x) => rect(P.stoneLight, x, 2, 4, 28)),
    );
  });

  it("keeps gravel, ripples, fence boards and platform warnings distinct", () => {
    expect(surface(T.PARK_PATH, "detail", 1).paint).toEqual([
      rect("#bca476", 6, 9, 3, 2),
      rect("#ead2a1", 17, 21, 5, 2),
    ]);

    expect(surface(T.WATER, "detail", 1).paint).toEqual([
      rect(P.waterLight, 7, 8, 10, 2),
      rect(P.waterLight, 19, 22, 8, 1),
      rect(P.waterDark, 7, 25, 6, 1),
    ]);

    const fence = surface(T.FENCE, "detail").paint;
    expect(fence.slice(2)).toEqual(
      [3, 11, 19, 27].map((x) => rect(P.woodDark, x, 6, 1, 26)),
    );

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

      expect(hidden.filter((p) => p.args[2] === 32)).toEqual(
        [0, 8, 16, 24].map((y) => rect(dark, 0, y, 32, 1)),
      );

      expect(hidden.filter((p) => p.args[2] === 1)).toEqual(
        masonry
          ? [
              rect(dark, 8, 0, 1, 8),
              rect(dark, 24, 8, 1, 8),
              rect(dark, 8, 16, 1, 8),
              rect(dark, 24, 24, 1, 8),
            ]
          : [],
      );

      expect(wall).toContainEqual(rect("#8ab4be", 7, 9, 18, 13));
      expect(wall).toContainEqual(rect(P.stoneLight, 4, 24, 24, 2));
      expect(hidden.some((p) => p.color === "#8ab4be")).toBe(false);

      expect(roof[0]).toEqual(rect(P.roof, 0, 0, 32, 32));
      expect(roof).toContainEqual(rect("#48656b", 24, 10, 1, 6));
      expect(surface(id, "canopy").paint).toEqual([]);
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

    expect(paint[0]).toEqual({
      kind: "rect",
      color: "#615749",
      alpha: 0.55,
      args: [0, 0, 32, 32],
    });

    expect(paint.slice(1, 3)).toEqual([
      {
        kind: "line",
        color: "#2f3539",
        alpha: 0.55,
        args: [-5, 5, 27, 37, 3],
      },
      {
        kind: "line",
        color: "#b6b2a0",
        alpha: 0.55,
        args: [-5, 5, 27, 37, 1],
      },
    ]);

    expect(paint.filter((p) => p.color === P.woodDark)).toHaveLength(3);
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
      rect("#adb9bf", 0, 0, 32, 32),
      rect("#dce4e4", 0, 0, 32, 4),
      rect("#62727e", 0, 28, 32, 4),
    ]);

    expect(blue.slice(0, 3)).toEqual(silver);
    expect(blue[3]).toEqual(rect("#397db6", 0, 7, 32, 18));
    expect(blue.slice(4)).toEqual([
      rect("#243e55", 4, 9, 10, 10),
      rect("#243e55", 18, 9, 10, 10),
      rect("#a3d5df", 5, 10, 8, 2),
      rect("#a3d5df", 19, 10, 8, 2),
    ]);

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

    expect(trunk[0]).toEqual({
      kind: "ellipse",
      color: P.shadow,
      alpha: 0.22,
      args: [34, 69, 23, 7],
    });
    expect(trunk[1]).toEqual(rect(P.woodDark, 25, 33, 14, 37));
    expect(trunk.some((p) => p.color === P.leaf)).toBe(false);

    expect(leaves.filter((p) => p.color === P.leafDark)).toHaveLength(4);
    expect(leaves.filter((p) => p.color === P.leaf)).toHaveLength(4);
    expect(leaves.filter((p) => p.color === P.leafLight)).toHaveLength(3);
    expect(leaves.some((p) => p.color === P.wood)).toBe(false);
    expect(leaves[leaves.length - 1]).toEqual(
      rect(P.grassLight, 45, 17, 4, 2),
    );
  });

  it("paints the fountain pool behind its pedestal and two water jets", () => {
    const paint = object("fountain");
    const pool = paint.findIndex((p) => p.color === P.water);
    const column = paint.findIndex((p) =>
      p.color === P.cream && p.args[0] === 44,
    );
    const jets = paint.filter((p) => p.kind === "curve");

    expect(pool).toBeGreaterThan(0);
    expect(column).toBeGreaterThan(pool);
    expect(paint.indexOf(jets[0])).toBeGreaterThan(column);
    expect(jets).toEqual([
      {
        kind: "curve",
        color: P.foam,
        alpha: 1,
        args: [43, 28, 29, 31, 31, 51, 2],
      },
      {
        kind: "curve",
        color: P.foam,
        alpha: 1,
        args: [53, 28, 67, 31, 65, 51, 2],
      },
    ]);
  });

  const features: [ObjectKind, string, number[]][] = [
    ["bench", P.woodLight, [3, 21, 26, 2]],
    ["lamp", P.gold, [9, 11, 14, 11]],
    ["door", P.gold, [21, 24, 3, 3]],
    ["sign", P.cream, [7, 8, 18, 10]],
    ["table", P.cream, [10, 7, 10, 8]],
    ["inlay", P.roof, [14, 14, 4, 4]],
    ["marker", P.purple, [7, 8, 18, 14]],
    ["venue", P.mint, [7, 8, 18, 14]],
  ];

  it.each(features)("draws the distinctive feature of %s", (kind, color, args) => {
    const paint = object(kind);
    expect(paint).toContainEqual(rect(color, ...args));
    expect(paint.filter((p) => p.kind === "rect")
      .every((p) => p.alpha === 1)).toBe(true);
  });

  it("places gold centres over both colours of flower", () => {
    const flowers = object("flowers");
    expect(flowers.filter((p) => p.color === P.coral)).toHaveLength(2);
    expect(flowers.filter((p) => p.color === P.cream)).toHaveLength(2);
    expect(flowers.filter((p) => p.color === P.gold)).toHaveLength(4);

    expect(flowers.slice(2, 4)).toEqual([
      rect(P.coral, 5, 10, 6, 4),
      rect(P.gold, 7, 11, 2, 2),
    ]);
  });

  it("gives a reader lowered eyes, bent arms and fingers over the pages", () => {
    const reader = recordingContext();
    const walker = recordingContext();

    paintResident(reader.ctx, 0, true);
    paintResident(walker.ctx, 1, false);

    for (const recording of [reader, walker]) {
      expect(recording.paint[0]).toEqual({
        kind: "ellipse",
        color: P.shadow,
        alpha: 0.22,
        args: [16, 37, 10, 2],
      });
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
