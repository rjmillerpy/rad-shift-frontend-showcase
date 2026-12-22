import { TILE_IDS } from "../data/tileset";
import { PALETTE, paintTile } from "../rendering/placeholderArt";
import {
  blockAt,
  buildingBounds,
  paintCut,
  roofLabel,
  streetCut,
  type Bounds,
} from "../rendering/streetEdges";

const { ROAD, SIDEWALK, GRASS, TRAIN_TRACK } = TILE_IDS;

const pairs = [
  [ROAD, SIDEWALK],
  [ROAD, GRASS],
  [SIDEWALK, GRASS],
] as const;

const corners = [
  ["NW", -1, -1],
  ["NE", 1, -1],
  ["SW", -1, 1],
  ["SE", 1, 1],
] as const;

function gridOf(tile: number): number[][] {
  return Array.from({ length: 3 }, () => Array<number>(3).fill(tile));
}

describe("streetCut", () => {
  for (const [tile, outside] of pairs) {
    for (const [corner, dx, dy] of corners) {
      for (const direction of [-1, 1]) {
        it(`cuts ${corner} of ${tile} against ${outside}, continuation ${direction}`, () => {
          const grid = gridOf(outside);
          grid[1][1] = tile;
          grid[1 - dy][1] = tile;
          grid[1][1 - dx] = tile;
          grid[1 - dy][1 - dx] = tile;
          grid[1 - direction * dy][1 + direction * dx] = tile;

          expect(streetCut(grid, 1, 1)).toEqual({ dx, dy, outside });
        });
      }
    }

    for (const side of [-1, 1]) {
      it(`leaves straight edges of ${tile} against ${outside} intact on side ${side}`, () => {
        const horizontal = gridOf(tile);
        const vertical = gridOf(tile);
        for (let i = 0; i < 3; i += 1) {
          horizontal[1 + side][i] = outside;
          vertical[i][1 + side] = outside;
        }
        expect(streetCut(horizontal, 1, 1)).toBeUndefined();
        expect(streetCut(vertical, 1, 1)).toBeUndefined();
      });
    }

    it(`preserves a square corner of ${tile} against ${outside}`, () => {
      const grid = [
        [outside, outside, outside],
        [outside, tile, tile],
        [outside, tile, tile],
      ];
      expect(streetCut(grid, 1, 1)).toBeUndefined();
    });
  }

  it("uses the grass beneath tracks when matching neighbours", () => {
    const grid = [
      [ROAD, TRAIN_TRACK, TRAIN_TRACK],
      [ROAD, ROAD, GRASS],
      [ROAD, ROAD, ROAD],
    ];
    expect(streetCut(grid, 1, 1)).toEqual({ dx: 1, dy: -1, outside: GRASS });
  });

  it("does not cut the opposite material back into the road", () => {
    const grid = [
      [ROAD, ROAD, SIDEWALK],
      [ROAD, SIDEWALK, SIDEWALK],
      [SIDEWALK, SIDEWALK, SIDEWALK],
    ];
    expect(streetCut(grid, 1, 1)).toBeUndefined();
  });
});

describe("paintCut", () => {
  for (const [corner, dx, dy] of corners) {
    it(`draws ${corner} on whole art pixels with a continuous one-pixel kerb`, () => {
      const edges: number[] = [];
      paintCut({ dx, dy, outside: GRASS }, 32, (x, y, width, edge) => {
        expect([x, y, width, edge].every(Number.isInteger)).toBe(true);
        expect(y).toBe(edges.length);
        expect(width).toBe(dy < 0 ? 31 - y : y);
        expect(x).toBe(dx < 0 ? 0 : 32 - width);
        expect(edge).toBe(dx < 0 ? x + width : x - 1);
        edges.push(edge);
      });
      expect(edges).toEqual(Array.from({ length: 32 }, (_, y) => dx === dy ? 31 - y : y));
    });
  }
});

describe("blockAt", () => {
  const blocks = [[2, 3, 5, 4], [8, 1, 9, 1]] as const;

  it("finds the block covering a tile, edges included", () => {
    expect(blockAt(blocks, 2, 3)).toEqual([2, 3, 5, 4]);
    expect(blockAt(blocks, 5, 4)).toEqual([2, 3, 5, 4]);
    expect(blockAt(blocks, 9, 1)).toEqual([8, 1, 9, 1]);
  });

  it("finds nothing outside every block, or on a map without blocks", () => {
    expect(blockAt(blocks, 6, 3)).toBeUndefined();
    expect(blockAt(blocks, 2, 5)).toBeUndefined();
    expect(blockAt(undefined, 2, 3)).toBeUndefined();
  });
});

describe("outdoor sidewalk detail without a neighbour cell", () => {
  for (const [corner, dx, dy] of corners) {
    it(`paints the ${corner} grass triangle and kerb over the slab joints`, () => {
      const ground = gridOf(GRASS);
      ground[1][1] = SIDEWALK;
      ground[1 - dy][1] = SIDEWALK;
      ground[1][1 - dx] = SIDEWALK;
      ground[1 - dy][1 - dx] = SIDEWALK;
      ground[1 - dy][1 + dx] = SIDEWALK;

      const pixels = Array.from({ length: 32 }, () =>
        Array<string>(32).fill(PALETTE.paving),
      );
      const context = {
        fillStyle: "",
        fillRect(x: number, y: number, width: number, height: number) {
          for (let row = y; row < y + height; row += 1) {
            pixels[row].fill(this.fillStyle, x, x + width);
          }
        },
      };

      // LayeredWorld supplies StreetMap but no InteriorCell for paving.
      paintTile(
        context as unknown as CanvasRenderingContext2D,
        SIDEWALK, "detail", 1, 1, true, false, undefined, { ground },
      );

      for (let y = 0; y < 32; y += 1) {
        const edge = dx === dy ? 31 - y : y;
        expect(pixels[y][edge]).toBe(PALETTE.roadDark);
        for (let x = 0; x < 32; x += 1) {
          if ((x - edge) * dx > 0) {
            expect(pixels[y][x]).toBe(PALETTE.grass);
          } else if (x !== edge) {
            expect(pixels[y][x]).not.toBe(PALETTE.grass);
          }
        }
      }
    });
  }
});

describe("building roof labels", () => {
  const home = TILE_IDS.BUILDING_RESIDENTIAL;

  it("uses authored bounds even when adjacent buildings share a material", () => {
    const ground = gridOf(home);
    const buildingBlocks = [[0, 0, 1, 2], [2, 0, 2, 2]] as const;
    const street = { ground, buildingBlocks };
    expect(buildingBounds(street, 0, 2)).toEqual([0, 0, 1, 2]);
    expect(buildingBounds(street, 1, 2)).toEqual([0, 0, 1, 2]);
    expect(buildingBounds(street, 2, 2)).toEqual([2, 0, 2, 2]);
  });

  it("finds a roof from a walkable approach without authored blocks", () => {
    const ground = [
      [home, home, home],
      [home, home, home],
      [GRASS, SIDEWALK, GRASS],
    ];
    expect(buildingBounds({ ground }, 0, 2)).toEqual([0, 0, 2, 1]);
    expect(buildingBounds({ ground: gridOf(GRASS) }, 1, 1)).toBeUndefined();
  });

  it("centres a townhome plaque on its roof despite an off-centre door", () => {
    const fit = roofLabel([7, 4, 9, 5], 32, 32, 68, 17);
    expect(fit.scale).toBe(1);
    expect(fit.x).toBe(272);
    expect(fit.y - 17 / 2).toBe(144);
  });

  const cases: readonly [Bounds, number, number][] = [
    [[2, 3, 2, 4], 150, 17],
    [[2, 3, 5, 6], 80, 110],
    [[2, 3, 5, 3], 68, 17],
  ];

  for (const [block, width, height] of cases) {
    it(`contains the entire padded plaque on roof ${block.join(",")}`, () => {
      const [west, north, east, south] = block;
      const fit = roofLabel(block, 32, 32, width, height);
      const halfWidth = width * fit.scale / 2;
      const scaledHeight = height * fit.scale;
      const bottom = north === south ? north * 32 + 7 : south * 32;

      expect(fit.scale).toBeGreaterThan(0);
      expect(fit.scale).toBeLessThanOrEqual(1);
      expect(fit.x - halfWidth).toBeGreaterThanOrEqual(west * 32);
      expect(fit.x + halfWidth).toBeLessThanOrEqual((east + 1) * 32);
      expect(fit.y - scaledHeight).toBeGreaterThanOrEqual(north * 32);
      expect(fit.y).toBeLessThanOrEqual(bottom);
      expect(fit.x).toBeCloseTo((west + east + 1) * 16);
      expect(fit.y - scaledHeight / 2).toBeCloseTo((north * 32 + bottom) / 2);
    });
  }
});
