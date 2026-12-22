import { TILE_IDS, type TileId } from "../data/tileset";
import type { ObjectKind, WorldMap } from "./worldModel";
import { MATERIALS as M, outlinedBox, pixelBox as box } from "./pixelArt";

type Context = CanvasRenderingContext2D;

export type InteriorProp =
  | "notice"
  | "leaflets"
  | "book"
  | "plaque"
  | "planter"
  | "inscription";

export type InteriorCell = {
  north: boolean;
  east: boolean;
  south: boolean;
  west: boolean;
  occupied: boolean;
  counter: boolean;
};

export const INDOOR_COLORS = {
  floor: "#e1c49b",
  floorLight: M.stoneLight,
  floorSeam: "#bc986f",
  rug: M.roof,
  rugDark: M.roofDark,
  rugLight: M.mint,
  runner: M.brick,
  runnerDark: M.brickDark,
  runnerLight: M.coral,
  trim: M.gold,
  wall: M.stone,
  wallLight: M.stoneLight,
  wallDark: M.stoneDark,
  slate: M.roof,
  slateLight: M.roofLight,
  slateDark: M.roofDark,
  wood: M.wood,
  woodLight: M.woodLight,
  woodDark: M.woodDark,
  ink: M.ink,
  paper: M.cream,
  shadow: M.shadow,
  brass: M.gold,
} as const;

const C = INDOOR_COLORS;

function contact(
  ctx: Context,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  ctx.save();
  ctx.globalAlpha *= 0.26;
  box(ctx, C.shadow, x, y, w, h);
  ctx.restore();
}

/**
 * Read neighbours from the complete authored grid. Chunk boundaries
 * therefore have no effect on rugs, runner borders or furniture joins.
 */
export function interiorCell(
  map: WorldMap,
  x: number,
  y: number,
  occupied: boolean,
): InteriorCell {
  const ground = map.layers.ground;
  const tile = ground[y][x];

  const counter =
    tile === TILE_IDS.FENCE &&
    x > 0 &&
    y > 0 &&
    x < map.width - 1 &&
    y < map.height - 1 &&
    map.layers.collision[y][x] === 1;

  return {
    north: ground[y - 1]?.[x] === tile,
    east: ground[y]?.[x + 1] === tile,
    south: ground[y + 1]?.[x] === tile,
    west: ground[y]?.[x - 1] === tile,
    occupied,
    counter,
  };
}

const ISOLATED: InteriorCell = {
  north: false,
  east: false,
  south: false,
  west: false,
  occupied: false,
  counter: false,
};

export function isolatedCell(cell: InteriorCell): boolean {
  return !cell.north && !cell.east && !cell.south && !cell.west;
}

function floor(
  ctx: Context,
  col: number,
  row: number,
): void {
  box(ctx, C.floor, 0, 0, 32, 32);

  for (let y = 0; y < 32; y += 8) {
    const course = row * 4 + y / 8;

    box(ctx, C.floorSeam, 0, y, 32, 1);
    box(ctx, C.floorLight, 0, y + 1, 32, 1);

    // Long staggered boards, with no grid line at every tile edge.
    if ((course + col) % 2 === 0) {
      const joint = 5 + (course * 11) % 23;
      box(ctx, C.floorSeam, joint, y, 1, 8);
    }
  }

  if ((col * 7 + row * 3) % 5 === 0) {
    box(ctx, C.floorSeam, 9, 13, 6, 1);
  }
}

function textile(
  ctx: Context,
  cell: InteriorCell,
  runner: boolean,
): void {
  const base = runner ? C.runner : C.rug;
  const dark = runner ? C.runnerDark : C.rugDark;
  const light = runner ? C.runnerLight : C.rugLight;

  box(ctx, base, 0, 0, 32, 32);

  // Only exposed edges receive binding. The inset gold line finishes
  // at the perpendicular binding when two outside edges meet.
  const left = cell.west ? 0 : 3;
  const right = cell.east ? 32 : 29;
  const top = cell.north ? 0 : 3;
  const bottom = cell.south ? 32 : 29;

  if (!cell.north) box(ctx, dark, 0, 0, 32, 2);
  if (!cell.south) box(ctx, dark, 0, 30, 32, 2);
  if (!cell.west) box(ctx, dark, 0, 0, 2, 32);
  if (!cell.east) box(ctx, dark, 30, 0, 2, 32);

  if (!cell.north) box(ctx, C.ink, 0, 0, 32, 1);
  if (!cell.south) box(ctx, C.ink, 0, 31, 32, 1);
  if (!cell.west) box(ctx, C.ink, 0, 0, 1, 32);
  if (!cell.east) box(ctx, C.ink, 31, 0, 1, 32);

  if (!cell.north) box(ctx, C.trim, left, 3, right - left, 1);
  if (!cell.south) box(ctx, C.trim, left, 28, right - left, 1);
  if (!cell.west) box(ctx, C.trim, 3, top, 1, bottom - top);
  if (!cell.east) box(ctx, C.trim, 28, top, 1, bottom - top);

  for (const x of [8, 22]) {
    for (const y of [8, 22]) {
      box(ctx, light, x, y, 2, 1);
    }
  }

  if (!cell.occupied) {
    box(ctx, light, 15, 12, 2, 8);
    box(ctx, light, 12, 15, 8, 2);
    box(ctx, base, 15, 15, 2, 2);
  }
}

function wall(
  ctx: Context,
  tile: TileId,
  cell: InteriorCell,
): void {
  const timber = tile === TILE_IDS.BUILDING_RESIDENTIAL;
  const brick = tile === TILE_IDS.BUILDING_COMMERCIAL;

  const base = timber ? C.wood : brick ? M.brick : C.wall;
  const light = timber ? C.woodLight : brick ? M.coral : C.wallLight;
  const dark = timber ? C.woodDark : brick ? M.brickDark : C.wallDark;

  box(ctx, base, 0, 0, 32, 32);

  if (timber) {
    for (const x of [0, 16]) {
      box(ctx, dark, x, 0, 1, 32);
      box(ctx, light, x + 1, 0, 1, 32);
    }

    box(ctx, dark, 0, 14, 32, 2);
    box(ctx, light, 0, 16, 32, 1);
  } else {
    for (let y = 0; y < 32; y += 8) {
      box(ctx, dark, 0, y, 32, 1);
      box(ctx, light, 0, y + 1, 32, 1);
      box(ctx, dark, y % 16 === 0 ? 8 : 24, y, 1, 8);
    }
  }

  if (!cell.north) {
    box(ctx, dark, 0, 0, 32, 3);
    box(ctx, light, 0, 3, 32, 2);
    box(ctx, C.ink, 0, 0, 32, 1);
  }

  if (!cell.south) {
    box(ctx, dark, 0, 25, 32, 7);
    box(ctx, light, 0, 25, 32, 2);
    box(ctx, C.woodDark, 0, 29, 32, 2);
    box(ctx, C.ink, 0, 31, 32, 1);
  }

  if (!cell.west) box(ctx, C.ink, 0, 0, 1, 32);
  if (!cell.east) box(ctx, C.ink, 31, 0, 1, 32);
}

function slate(
  ctx: Context,
  col: number,
  row: number,
): void {
  box(ctx, C.slate, 0, 0, 32, 32);

  for (const y of [0, 16]) {
    const x = y === 0 ? 7 : 23;
    box(ctx, C.slateDark, 0, y, 32, 1);
    box(ctx, C.slateLight, 0, y + 1, 32, 1);
    box(ctx, C.slateDark, x, y, 1, 16);
  }

  if ((col * 11 + row * 7) % 4 === 0) {
    box(ctx, C.slateLight, 11, 9, 5, 1);
    box(ctx, C.slateDark, 18, 24, 3, 1);
  }
}

/**
 * Indoor surfaces are rendered entirely in the background texture.
 * Every tile gets exactly one opaque 32 × 32 base fill.
 */
export function paintInteriorTile(
  ctx: Context,
  tile: TileId,
  col: number,
  row: number,
  cell: InteriorCell = ISOLATED,
): void {
  switch (tile) {
    case TILE_IDS.GRASS:
      if (isolatedCell(cell)) {
        floor(ctx, col, row);

        if (!cell.occupied) {
          paintInteriorProp(ctx, "planter");
        }
      } else {
        textile(ctx, cell, false);
      }
      return;

    case TILE_IDS.PARK_PATH:
      textile(ctx, cell, true);
      return;

    case TILE_IDS.BUILDING_COMMERCIAL:
    case TILE_IDS.BUILDING_MUNICIPAL:
    case TILE_IDS.BUILDING_RESIDENTIAL:
      wall(ctx, tile, cell);
      return;

    case TILE_IDS.FENCE:
      if (cell.counter) {
        floor(ctx, col, row);
      } else {
        wall(ctx, TILE_IDS.BUILDING_RESIDENTIAL, cell);
      }
      return;

    case TILE_IDS.TRAIN_PLATFORM:
    case TILE_IDS.TRAIN_TRACK:
    case TILE_IDS.TRAIN:
    case TILE_IDS.TRAIN_BLUE:
    case TILE_IDS.ROAD:
    case TILE_IDS.CROSSWALK:
      slate(ctx, col, row);
      return;

    case TILE_IDS.WATER:
      box(ctx, M.waterDark, 0, 0, 32, 32);
      box(ctx, M.waterLight, 5, 9, 10, 1);
      box(ctx, M.waterLight, 18, 22, 8, 1);

      if (!cell.north) box(ctx, C.slateDark, 0, 0, 32, 3);
      if (!cell.south) box(ctx, C.slateLight, 0, 29, 32, 3);
      if (!cell.west) box(ctx, C.slateDark, 0, 0, 3, 32);
      if (!cell.east) box(ctx, C.slateLight, 29, 0, 3, 32);
      return;

    default:
      floor(ctx, col, row);
  }
}

/**
 * Choose art from existing placement semantics and surface information.
 * No map-specific or entity-specific lookup is required.
 */
export function interiorPropFor(
  kind: ObjectKind,
  tile: TileId,
  cell: InteriorCell,
  seed: number,
): InteriorProp | null {
  if (kind !== "sign" && kind !== "marker" && kind !== "venue") {
    return null;
  }

  if (cell.counter) return "plaque";

  if (
    tile === TILE_IDS.BUILDING_COMMERCIAL ||
    tile === TILE_IDS.BUILDING_MUNICIPAL ||
    tile === TILE_IDS.BUILDING_RESIDENTIAL
  ) {
    return "notice";
  }

  if (kind === "sign") return "notice";

  if (tile === TILE_IDS.GRASS && isolatedCell(cell)) {
    return "planter";
  }

  if (
    tile === TILE_IDS.TRAIN_PLATFORM ||
    tile === TILE_IDS.TRAIN_TRACK ||
    tile === TILE_IDS.ROAD
  ) {
    return "inscription";
  }

  return seed % 2 === 0 ? "book" : "leaflets";
}

export function paintInteriorProp(
  ctx: Context,
  prop: InteriorProp,
): void {
  switch (prop) {
    case "notice":
      contact(ctx, 6, 7, 23, 20);
      outlinedBox(ctx, C.woodLight, 4, 4, 24, 20);
      box(ctx, C.woodDark, 5, 21, 22, 2);
      box(ctx, C.paper, 7, 7, 18, 14);
      box(ctx, M.brick, 9, 9, 12, 2);
      box(ctx, C.wallDark, 9, 13, 13, 1);
      box(ctx, C.wallDark, 9, 16, 9, 1);
      box(ctx, C.brass, 15, 6, 2, 2);
      return;

    case "plaque":
      // Fits entirely on the top plane of a counter.
      contact(ctx, 8, 10, 17, 3);
      outlinedBox(ctx, C.brass, 7, 3, 18, 9);
      box(ctx, C.paper, 9, 4, 14, 1);
      box(ctx, C.woodDark, 11, 6, 10, 1);
      box(ctx, C.woodDark, 11, 8, 6, 1);
      box(ctx, C.ink, 6, 11, 20, 2);
      return;

    case "leaflets":
      contact(ctx, 7, 26, 20, 4);
      outlinedBox(ctx, C.woodDark, 8, 8, 16, 19);
      box(ctx, C.wood, 10, 9, 12, 16);
      outlinedBox(ctx, C.wood, 6, 25, 20, 3);

      for (const y of [5, 13]) {
        outlinedBox(ctx, C.paper, 8, y, 8, 9);
        outlinedBox(ctx, M.foam, 16, y + 1, 8, 8);
        box(ctx, M.brick, 10, y + 2, 4, 1);
        box(ctx, C.rug, 18, y + 3, 4, 1);
        box(ctx, C.woodLight, 7, y + 7, 18, 2);
        box(ctx, C.woodDark, 7, y + 9, 18, 1);
      }
      return;

    case "book":
      contact(ctx, 5, 25, 23, 4);
      outlinedBox(ctx, C.woodDark, 11, 15, 10, 12);
      box(ctx, C.wood, 13, 17, 6, 9);
      outlinedBox(ctx, C.wood, 7, 25, 18, 3);
      box(ctx, C.ink, 4, 8, 24, 13);
      box(ctx, C.woodLight, 5, 9, 22, 10);
      outlinedBox(ctx, M.brickDark, 6, 5, 20, 14);
      box(ctx, C.paper, 7, 6, 8, 11);
      box(ctx, M.stoneLight, 16, 7, 9, 10);
      box(ctx, C.wallDark, 15, 8, 1, 10);

      for (const y of [9, 12]) {
        box(ctx, C.wallDark, 9, y, 5, 1);
        box(ctx, C.wallDark, 18, y + 1, 5, 1);
      }

      box(ctx, M.coral, 20, 16, 2, 4);
      return;

    case "planter":
      contact(ctx, 7, 25, 19, 4);
      outlinedBox(ctx, M.brick, 9, 16, 14, 11);
      box(ctx, M.brickDark, 19, 18, 3, 8);
      box(ctx, M.coral, 11, 19, 2, 6);
      outlinedBox(ctx, M.woodLight, 7, 14, 18, 5);
      box(ctx, M.leafDark, 15, 7, 2, 9);
      outlinedBox(ctx, M.leaf, 7, 7, 8, 6);
      outlinedBox(ctx, M.leaf, 17, 5, 8, 7);
      outlinedBox(ctx, M.leaf, 12, 3, 7, 9);
      box(ctx, M.leafLight, 13, 4, 3, 4);
      box(ctx, M.leafLight, 18, 6, 4, 2);
      outlinedBox(ctx, M.leaf, 11, 10, 9, 5);
      return;

    case "inscription":
      contact(ctx, 6, 10, 22, 16);
      outlinedBox(ctx, C.slateLight, 5, 7, 22, 17);
      box(ctx, C.slateDark, 6, 21, 20, 2);
      box(ctx, C.wallLight, 7, 9, 18, 1);

      for (const x of [10, 15, 20]) {
        box(ctx, C.slateDark, x, 12, 2, 6);
        box(ctx, C.slateDark, x + 1, 11, 2, 3);
        box(ctx, C.wallLight, x + 2, 14, 1, 5);
      }

      box(ctx, C.brass, 8, 19, 15, 1);
      return;
  }
}

export function paintCounter(
  ctx: Context,
  cell: InteriorCell = ISOLATED,
): void {
  contact(ctx, 0, 27, 32, 5);

  // Recessed toe kick and inset cabinet face.
  box(ctx, C.ink, 0, 10, 32, 19);
  box(ctx, C.wood, 1, 14, 30, 13);
  box(ctx, C.woodDark, 3, 16, 26, 10);
  box(ctx, C.wood, 4, 17, 24, 8);
  box(ctx, C.woodLight, 5, 17, 22, 1);
  box(ctx, C.ink, 13, 19, 6, 3);
  box(ctx, C.brass, 14, 19, 4, 2);
  box(ctx, C.woodDark, 2, 27, 28, 1);

  // Continuous top with a projecting lip and undershadow.
  box(ctx, C.ink, 0, 1, 32, 13);
  box(ctx, C.woodLight, 0, 2, 32, 9);
  box(ctx, C.floorLight, 0, 2, 32, 1);
  box(ctx, C.wood, 0, 8, 32, 2);
  box(ctx, C.woodLight, 0, 10, 32, 2);
  box(ctx, C.woodDark, 0, 12, 32, 1);

  if (!cell.west) box(ctx, C.ink, 0, 2, 1, 11);
  if (!cell.east) box(ctx, C.ink, 31, 2, 1, 11);
}

export function paintShelf(ctx: Context): void {
  contact(ctx, 3, 42, 28, 5);
  outlinedBox(ctx, C.woodDark, 2, 4, 28, 40);
  box(ctx, C.ink, 5, 8, 22, 32);

  for (const y of [9, 19, 29]) {
    const spines = [M.coral, C.brass, M.mint, C.paper, M.roofLight];

    for (let i = 0; i < spines.length; i += 1) {
      const x = 6 + i * 4;
      const offset = (i + y) % 3;

      box(ctx, spines[i], x, y + offset, 3, 7 - offset);
      box(ctx, C.paper, x, y + 3, 3, 1);
    }

    box(ctx, C.woodDark, 4, y + 7, 24, 3);
    box(ctx, C.woodLight, 4, y + 7, 24, 1);
  }

  box(ctx, C.wood, 3, 7, 2, 34);
  box(ctx, C.woodLight, 27, 7, 2, 34);
  outlinedBox(ctx, C.wood, 1, 2, 30, 6);
  box(ctx, C.woodLight, 2, 3, 28, 2);
  box(ctx, C.woodDark, 2, 6, 28, 1);
  box(ctx, C.wood, 3, 40, 26, 2);
  box(ctx, C.ink, 4, 42, 24, 2);
}

export function paintExit(ctx: Context): void {
  // The deep recess sits behind the avatar. Both jambs and the
  // threshold remain visible while the player occupies the doorway.
  box(ctx, C.ink, 2, 3, 28, 26);
  box(ctx, C.ink, 5, 5, 22, 22);
  box(ctx, C.slateDark, 7, 6, 18, 15);
  box(ctx, C.slate, 8, 7, 16, 2);

  for (const x of [2, 26]) {
    box(ctx, C.ink, x, 3, 4, 25);
    box(ctx, C.woodLight, x + 1, 5, 2, 20);
    box(ctx, C.brass, x, 21, 4, 2);
    outlinedBox(ctx, C.wood, x - 1, 25, 6, 3);
  }

  box(ctx, C.ink, 1, 1, 30, 5);
  box(ctx, C.woodLight, 2, 2, 28, 2);
  box(ctx, C.brass, 12, 3, 8, 2);

  box(ctx, C.wallDark, 3, 25, 26, 5);
  box(ctx, C.wallLight, 3, 25, 26, 2);
  box(ctx, C.ink, 5, 21, 22, 10);
  box(ctx, C.rug, 6, 22, 20, 8);
  box(ctx, C.trim, 7, 23, 18, 1);
  box(ctx, C.trim, 7, 28, 18, 1);

  for (const x of [8, 12, 16, 20, 24]) {
    box(ctx, C.trim, x, 30, 1, 2);
  }
}
