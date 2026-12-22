import { TILE_IDS, type TileId } from "../data/tileset";
import { blockAt, paintCut, streetCut, type StreetMap } from "./streetEdges";
import type { ObjectKind, StaticLayer } from "./worldModel";
import {
  MATERIALS,
  artDensity,
  outlinedBox,
  pixelBox as rect,
  pixelOval as ellipse,
} from "./pixelArt";
import {
  paintCounter,
  paintExit,
  paintInteriorTile,
  paintShelf,
  type InteriorCell,
} from "./interiorArt";

type Context = CanvasRenderingContext2D;

export const PALETTE = {
  ...MATERIALS,
  grass: "#91bf80",
  grassLight: "#b5d991",
  grassDark: "#60976a",
  paving: "#ded8c4",
  seam: "#b6ae9c",
  road: "#727985",
  roadLight: "#9295a0",
  roadDark: "#555d6c",
  path: "#d9b982",
} as const;

const P = PALETTE;

// Read the full grid so a chunk boundary cannot interrupt a diagonal.
// The original detail pass supplies the uncut half of each tile.
function streetEdge(
  ctx: Context,
  tile: TileId,
  col: number,
  row: number,
  street: StreetMap | undefined,
): void {
  if (!street) return;
  const grid = street.ground;
  if (grid[row]?.[col] !== tile) return;
  const cut = streetCut(grid, col, row);
  if (!cut) return;

  const paving = cut.outside === TILE_IDS.SIDEWALK;
  paintCut(cut, 32, (x, y, width, edge) => {
    const fill = (color: string, start: number, length: number) => {
      if (length > 0) rect(ctx, color, start, y, length, 1);
    };
    fill(paving ? P.paving : P.grass, x, width);
    if (paving) {
      // Continue the slab grid into the clipped half of the tile.
      if (y % 16 === 0) fill(P.seam, x, width);
      if (y % 16 === 1) fill(P.stoneLight, x, width);
      for (const joint of [0, 16]) {
        if (joint >= x && joint < x + width) {
          fill(P.seam, joint, 1);
        }
        if (y % 16 !== 0 && joint + 1 >= x && joint + 1 < x + width) {
          fill(P.stoneLight, joint + 1, 1);
        }
      }
    }
    // Keep the kerb above both the outside fill and the slab joints.
    fill(P.roadDark, edge, 1);
  });
}

// A shallow frontage has no spare tile behind its doorway. Give the
// façade a tiled cap within its own footprint, below the door sprite.
function shallowRoof(
  ctx: Context,
  col: number,
  row: number,
  street: StreetMap | undefined,
): void {
  const block = blockAt(street?.buildingBlocks, col, row);
  if (!block || block[1] !== block[3]) return;
  rect(ctx, P.roof, 0, 0, 32, 7);
  rect(ctx, P.ink, 0, 0, 32, 1);
  rect(ctx, P.roofLight, 0, 1, 32, 1);
  for (const x of [4, 20]) {
    rect(ctx, P.roofDark, x, 1, 1, 5);
    rect(ctx, P.roofDark, x - 2, 5, 2, 1);
  }
  rect(ctx, P.roofDark, 0, 6, 32, 1);
}

function line(
  ctx: Context,
  color: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  width = 1,
): void {
  const scale = artDensity(ctx);
  let x = Math.round(x1 * scale);
  let y = Math.round(y1 * scale);
  const endX = Math.round(x2 * scale);
  const endY = Math.round(y2 * scale);
  const dx = Math.abs(endX - x);
  const dy = -Math.abs(endY - y);
  const sx = x < endX ? 1 : -1;
  const sy = y < endY ? 1 : -1;
  const size = Math.max(1, Math.round(width * scale));
  const inset = Math.floor(size / 2);
  let error = dx + dy;

  ctx.fillStyle = color;
  for (;;) {
    ctx.fillRect(x - inset, y - inset, size, size);
    if (x === endX && y === endY) break;
    const twice = error * 2;
    if (twice >= dy) {
      error += dy;
      x += sx;
    }
    if (twice <= dx) {
      error += dx;
      y += sy;
    }
  }
}

function shadow(
  ctx: Context,
  x: number,
  y: number,
  rx: number,
  ry: number,
): void {
  ctx.save();
  ctx.globalAlpha *= 0.22;
  ellipse(ctx, P.shadow, x, y, rx, ry);
  ctx.restore();
}

function tileSeed(col: number, row: number): number {
  let value = Math.imul(col + 1, 374761393) + Math.imul(row + 1, 668265263);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return (value ^ (value >>> 16)) >>> 0;
}

function paintGrass(ctx: Context, col: number, row: number): void {
  const seed = tileSeed(col, row);
  // Leave three tiles in five bare; the rest carry two or three tufts.
  const density = seed % 5;
  if (density < 3) return;
  const count = density - 1;

  // Distinct anchor residues prevent repeated clusters in any 3 × 3 block.
  const ax = ((col % 3) + 3) % 3;
  const ay = ((row % 3) + 3) % 3;
  const anchorX = 1 + ax + 3 * ((seed >>> 4) % 7);
  const anchorY = 7 + ay + 3 * ((seed >>> 10) % 6);
  const side = (seed & 1) ? 1 : -1;

  for (let i = 0; i < count; i += 1) {
    const bits = tileSeed(col * 5 + i, row * 7 + i);
    const dx = i === 0 ? 0 : i === 1 ? 6 + bits % 2 : 1 + bits % 3;
    const dy = i === 0 ? 0 : i === 1 ? (bits >>> 8) % 4 : -5 - ((bits >>> 8) % 2);
    const x = anchorX + dx;
    const y = anchorY + side * dy;
    const height = 2 + ((bits >>> 16) & 1);

    rect(ctx, P.grassDark, x, y, 1, 2);
    rect(ctx, P.grassDark, x + 1, y + 1, 2, 1);
    rect(ctx, P.grassDark, x + 2, y + 2 - height, 1, height);
    rect(ctx, P.grassLight, x + 1, y - 1, 1, 2);
  }
}

/**
 * The authored diagonal occupies three adjoining tiles per row.
 * Rasterise one continuous pair of rails in that shared coordinate system.
 * Each scanline is clipped locally, including at chunk boundaries.
 */
function paintTrack(ctx: Context, cell?: InteriorCell): void {
  const offset = cell?.east && !cell.west
    ? 32
    : cell?.west && !cell.east ? -32 : 0;

  ctx.save();
  ctx.globalAlpha *= 0.55;

  for (let y = 0; y < 32; y += 1) {
    const center = y + offset;
    const span = (color: string, start: number, end: number) => {
      const left = Math.max(0, start);
      const right = Math.min(32, end);
      if (right > left) rect(ctx, color, left, y, right - left, 1);
    };

    // Sleepers run perpendicular to the rails, at a constant world phase.
    for (let sum = -16; sum <= 80; sum += 16) {
      const x = sum - y + offset;
      span(P.woodDark, Math.max(center - 16, x), Math.min(center + 17, x + 4));
    }

    for (const rail of [center - 10, center + 10]) {
      span(P.ink, rail - 2, rail + 3);
      span(P.paving, rail - 1, rail + 1);
    }
  }

  ctx.restore();
}

export function paintTile(
  ctx: Context,
  tile: TileId,
  layer: StaticLayer,
  col: number,
  row: number,
  outdoors: boolean,
  exposedSouth: boolean,
  cell?: InteriorCell,
  street?: StreetMap,
): void {
  // Interior art owns every pass for indoor tiles. In particular,
  // outdoor grass details and elevated trains cannot leak into rooms.
  if (!outdoors) {
    if (layer === "ground") {
      paintInteriorTile(ctx, tile, col, row, cell);
    }
    return;
  }

  const variant = (col * 37 + row * 19 + col * row * 3) % 17;

  if (layer === "ground") {
    switch (tile) {
      case TILE_IDS.GRASS:
        rect(ctx, P.grass, 0, 0, 32, 32);
        return;

      case TILE_IDS.SIDEWALK:
        rect(ctx, P.paving, 0, 0, 32, 32);
        return;

      case TILE_IDS.ROAD:
      case TILE_IDS.CROSSWALK:
        rect(ctx, P.road, 0, 0, 32, 32);
        return;

      case TILE_IDS.BUILDING_COMMERCIAL:
        rect(ctx, P.brick, 0, 0, 32, 32);
        return;

      case TILE_IDS.BUILDING_RESIDENTIAL:
        rect(ctx, P.woodLight, 0, 0, 32, 32);
        return;

      case TILE_IDS.BUILDING_MUNICIPAL:
        rect(ctx, P.stone, 0, 0, 32, 32);
        return;

      case TILE_IDS.PARK_PATH:
        rect(ctx, P.path, 0, 0, 32, 32);
        return;

      case TILE_IDS.WATER:
        rect(ctx, P.water, 0, 0, 32, 32);
        return;

      case TILE_IDS.FENCE:
        rect(ctx, P.wood, 0, 0, 32, 32);
        return;

      case TILE_IDS.TRAIN_PLATFORM:
        rect(ctx, P.roadLight, 0, 0, 32, 32);
        return;

      case TILE_IDS.TRAIN_TRACK:
      case TILE_IDS.TRAIN:
      case TILE_IDS.TRAIN_BLUE:
        rect(ctx, P.grass, 0, 0, 32, 32);
        return;
    }
  }

  if (layer === "detail") {
    switch (tile) {
      case TILE_IDS.GRASS:
        paintGrass(ctx, col, row);
        return;

      case TILE_IDS.SIDEWALK:
        for (const y of [0, 16]) {
          rect(ctx, P.seam, 0, y, 32, 1);
          rect(ctx, P.stoneLight, 0, y + 1, 32, 1);
          for (const x of [0, 16]) {
            rect(ctx, P.seam, x, y, 1, 16);
            rect(ctx, P.stoneLight, x + 1, y + 1, 1, 15);
          }
        }

        if (variant < 3) rect(ctx, P.seam, 6 + variant, 23, 3, 1);
        streetEdge(ctx, tile, col, row, street);
        return;

      case TILE_IDS.ROAD:
      case TILE_IDS.CROSSWALK: {
        const seed = tileSeed(col, row);
        for (let i = 0; i < 3 + seed % 3; i += 1) {
          const bits = tileSeed(col * 7 + i, row * 5 + i);
          const x = 3 + bits % 25;
          const y = 3 + (bits >>> 8) % 26;
          rect(ctx, i % 2 ? P.roadDark : P.roadLight, x, y, 1 + (bits & 1), 1);
        }

        if (cell) {
          if (!cell.north) rect(ctx, P.roadDark, 0, 0, 32, 1);
          if (!cell.south) rect(ctx, P.roadDark, 0, 31, 32, 1);
          if (!cell.west) rect(ctx, P.roadDark, 0, 0, 1, 32);
          if (!cell.east) rect(ctx, P.roadDark, 31, 0, 1, 32);
          if (tile === TILE_IDS.ROAD) streetEdge(ctx, tile, col, row, street);
        }

        if (tile === TILE_IDS.CROSSWALK) {
          for (let x = 2; x < 32; x += 8) {
            rect(ctx, P.stoneLight, x, 2, 4, 28);
          }
        }
        return;
      }

      case TILE_IDS.PARK_PATH:
        rect(ctx, P.stoneDark, 3 + variant, 9, 3, 2);
        rect(ctx, P.stoneLight, 17, 21, 5, 1);
        return;

      case TILE_IDS.WATER:
        rect(ctx, P.waterLight, 4 + variant % 5, 8, 10, 2);
        rect(ctx, P.waterLight, 19, 22, 8, 1);
        rect(ctx, P.waterDark, 7, 25, 6, 1);
        return;

      case TILE_IDS.TRAIN_PLATFORM:
        rect(ctx, P.roadDark, 0, 0, 32, 1);
        rect(ctx, P.roadDark, 0, 0, 1, 32);
        rect(ctx, P.gold, 0, 26, 32, 3);
        return;

      case TILE_IDS.FENCE:
        rect(ctx, P.ink, 0, 0, 32, 1);
        rect(ctx, P.woodLight, 0, 1, 32, 4);
        rect(ctx, P.ink, 0, 5, 32, 1);
        for (let x = 3; x < 32; x += 8) {
          rect(ctx, P.woodDark, x, 6, 1, 25);
          rect(ctx, P.woodLight, x + 1, 6, 1, 25);
        }
        rect(ctx, P.ink, 0, 31, 32, 1);
        return;

      case TILE_IDS.BUILDING_COMMERCIAL:
      case TILE_IDS.BUILDING_MUNICIPAL:
      case TILE_IDS.BUILDING_RESIDENTIAL: {
        const masonry = tile !== TILE_IDS.BUILDING_RESIDENTIAL;
        const dark = tile === TILE_IDS.BUILDING_COMMERCIAL
          ? P.brickDark
          : tile === TILE_IDS.BUILDING_MUNICIPAL
            ? P.stoneDark
            : P.woodDark;

        for (let y = 0; y < 32; y += 8) {
          rect(ctx, dark, 0, y, 32, 1);
          if (masonry) {
            const joint = y % 16 === 0 ? 4 : 12;
            rect(ctx, dark, joint, y, 1, 8);
            rect(ctx, dark, joint + 16, y, 1, 8);
          } else {
            rect(ctx, P.wood, 0, y + 1, 32, 1);
          }
        }

        if (exposedSouth) {
          rect(ctx, P.ink, 0, 0, 32, 1);
          rect(ctx, dark, 0, 1, 32, 2);
          rect(ctx, dark, 0, 29, 32, 2);
          rect(ctx, P.ink, 0, 31, 32, 1);

          if (!cell?.occupied) {
            outlinedBox(ctx, P.waterDark, 5, 7, 22, 18);
            rect(ctx, P.waterLight, 7, 10, 18, 12);
            rect(ctx, P.foam, 8, 10, 5, 1);
            rect(ctx, P.foam, 8, 11, 2, 2);
            rect(ctx, P.foam, 19, 10, 3, 1);
            rect(ctx, P.ink, 15, 8, 1, 16);
            rect(ctx, P.ink, 6, 15, 20, 1);
            rect(ctx, P.ink, 4, 24, 24, 3);
            rect(ctx, P.stoneLight, 5, 24, 22, 2);
          }
          if (cell && !cell.north) shallowRoof(ctx, col, row, street);
        }

        if (cell && !cell.north) rect(ctx, P.ink, 0, 0, 32, 1);
        if (cell && !cell.west) rect(ctx, P.ink, 0, 0, 1, 32);
        if (cell && !cell.east) rect(ctx, P.ink, 31, 0, 1, 32);
        return;
      }

      default:
        return;
    }
  }

  if (layer === "canopy") {
    if (tile === TILE_IDS.TRAIN_TRACK) {
      paintTrack(ctx, cell);
      return;
    }

    if (
      !exposedSouth &&
      (
        tile === TILE_IDS.BUILDING_COMMERCIAL ||
        tile === TILE_IDS.BUILDING_RESIDENTIAL ||
        tile === TILE_IDS.BUILDING_MUNICIPAL
      )
    ) {
      rect(ctx, P.roof, 0, 0, 32, 32);

      for (let y = 0; y < 32; y += 8) {
        const joint = y % 16 === 0 ? 4 : 12;
        rect(ctx, P.roofDark, 0, y, 32, 1);
        rect(ctx, P.roofLight, 0, y + 1, 32, 1);
        for (const x of [joint, joint + 16]) {
          rect(ctx, P.roofDark, x, y + 1, 1, 7);
          rect(ctx, P.roofDark, x - 2, y + 7, 2, 1);
        }
      }

      // Outline the building perimeter, never individual roof tiles.
      if (cell && !cell.north) rect(ctx, P.ink, 0, 0, 32, 1);
      if (cell && !cell.south) rect(ctx, P.ink, 0, 31, 32, 1);
      if (cell && !cell.west) rect(ctx, P.ink, 0, 0, 1, 32);
      if (cell && !cell.east) rect(ctx, P.ink, 31, 0, 1, 32);
    }
    return;
  }

  if (
    layer === "train" &&
    (tile === TILE_IDS.TRAIN || tile === TILE_IDS.TRAIN_BLUE)
  ) {
    rect(ctx, P.paving, 0, 0, 32, 32);
    rect(ctx, P.ink, 0, 0, 32, 1);
    rect(ctx, P.stoneLight, 0, 1, 32, 3);
    rect(ctx, P.roadDark, 0, 28, 32, 3);
    rect(ctx, P.ink, 0, 31, 32, 1);

    if (tile === TILE_IDS.TRAIN_BLUE) {
      rect(ctx, P.waterDark, 0, 7, 32, 18);
      for (const x of [4, 18]) {
        outlinedBox(ctx, P.roofDark, x, 9, 10, 10);
        rect(ctx, P.waterLight, x + 1, 10, 8, 2);
      }
    }
  }
}

function paintTree(ctx: Context, foreground: boolean): void {
  if (!foreground) {
    shadow(ctx, 34, 69, 23, 7);
    outlinedBox(ctx, P.wood, 25, 33, 14, 37);
    rect(ctx, P.woodDark, 35, 40, 3, 28);
    rect(ctx, P.woodLight, 27, 48, 3, 17);
    rect(ctx, P.woodDark, 30, 56, 2, 5);
    rect(ctx, P.ink, 23, 64, 18, 6);
    rect(ctx, P.ink, 20, 67, 24, 4);
    rect(ctx, P.wood, 24, 64, 16, 5);
    rect(ctx, P.wood, 21, 68, 22, 2);
    rect(ctx, P.woodLight, 24, 66, 5, 2);
    rect(ctx, P.woodDark, 35, 65, 4, 4);
    return;
  }

  // Draw the complete silhouette before filling the overlapping leaf
  // clusters. This keeps the outer ink continuous across the crown.
  const crown = [
    [31, 17, 17, 15],
    [18, 29, 15, 14],
    [44, 28, 17, 15],
    [31, 38, 19, 15],
  ];
  const inset = 1 / artDensity(ctx);

  for (const [x, y, rx, ry] of crown) {
    ellipse(ctx, P.ink, x, y, rx, ry);
  }
  for (const [x, y, rx, ry] of crown) {
    ellipse(ctx, P.leafDark, x, y, rx - inset, ry - inset);
  }
  for (const [x, y, rx, ry] of crown) {
    ellipse(ctx, P.leaf, x - 1, y - 2, rx - 2, ry - 3);
  }

  for (const [x, y, w] of [
    [23, 8, 10], [19, 11, 14], [17, 14, 10],
    [10, 22, 9], [8, 25, 8], [35, 17, 9],
    [38, 20, 11], [25, 30, 7],
  ]) {
    rect(ctx, P.leafLight, x, y, w, 3);
  }

  for (const [x, y] of [[18, 33], [36, 39], [47, 29], [29, 43]]) {
    rect(ctx, P.leafDark, x, y, 4, 2);
    rect(ctx, P.leafDark, x + 3, y - 2, 3, 2);
  }
}

function paintFountain(ctx: Context): void {
  // Stepped corners and a raised stone lip around the pool.
  rect(ctx, P.ink, 4, 0, 88, 96);
  rect(ctx, P.ink, 0, 4, 96, 88);
  rect(ctx, P.ink, 2, 2, 92, 92);
  rect(ctx, P.stoneDark, 5, 1, 86, 94);
  rect(ctx, P.stoneDark, 1, 5, 94, 86);
  rect(ctx, P.stoneDark, 3, 3, 90, 90);
  rect(ctx, P.stoneLight, 5, 1, 86, 90);
  rect(ctx, P.stoneLight, 1, 5, 94, 84);
  outlinedBox(ctx, P.waterDark, 6, 6, 84, 84);
  rect(ctx, P.water, 9, 10, 78, 77);

  for (let i = 0; i < 5; i += 1) {
    const offset = 12 + i * 17;
    rect(ctx, P.stoneDark, offset, 1, 1, 5);
    rect(ctx, P.stoneDark, offset, 90, 1, 4);
    rect(ctx, P.stoneDark, 1, offset, 5, 1);
    rect(ctx, P.stoneDark, 90, offset, 5, 1);
  }

  for (const [x, y, width] of [
    [12, 18, 15], [64, 26, 12], [15, 66, 16],
    [62, 75, 13], [33, 79, 9], [17, 36, 8],
  ]) {
    rect(ctx, P.waterLight, x, y, width, 1);
    rect(ctx, P.waterLight, x + width - 3, y - 1, 4, 1);
  }

  shadow(ctx, 50, 61, 29, 12);
  ellipse(ctx, P.ink, 48, 57, 27, 14);
  ellipse(ctx, P.stoneDark, 48, 57, 26, 13);
  ellipse(ctx, P.ink, 48, 53, 27, 13);
  ellipse(ctx, P.stoneLight, 48, 53, 26, 12);
  ellipse(ctx, P.waterDark, 48, 52, 22, 9);
  ellipse(ctx, P.water, 48, 51, 20, 7);

  outlinedBox(ctx, P.stoneDark, 41, 31, 14, 24);
  rect(ctx, P.stoneLight, 43, 31, 8, 21);
  rect(ctx, P.ink, 40, 52, 16, 4);
  rect(ctx, P.stoneLight, 41, 52, 14, 2);

  ellipse(ctx, P.ink, 48, 32, 16, 8);
  ellipse(ctx, P.stoneDark, 48, 32, 15, 7);
  ellipse(ctx, P.ink, 48, 29, 16, 7);
  ellipse(ctx, P.stoneLight, 48, 29, 15, 6);
  ellipse(ctx, P.waterDark, 48, 28, 12, 4);
  ellipse(ctx, P.waterLight, 48, 27, 10, 3);

  for (const side of [-1, 1]) {
    line(ctx, P.foam, 48 + side * 5, 28, 48 + side * 11, 30, 2);
    line(ctx, P.foam, 48 + side * 11, 30, 48 + side * 15, 35, 2);
    line(ctx, P.foam, 48 + side * 15, 35, 48 + side * 17, 43, 2);
    rect(ctx, P.foam, 47 + side * 17, 43, 2, 8);

    rect(ctx, P.foam, 46 + side * 17, 50, 5, 2);
    rect(ctx, P.foam, 47 + side * 8, 59, 3, 2);
  }

  rect(ctx, P.waterLight, 46, 15, 4, 12);
  rect(ctx, P.foam, 47, 12, 2, 12);
  ellipse(ctx, P.foam, 48, 13, 4, 3);
  rect(ctx, P.foam, 40, 19, 2, 3);
  rect(ctx, P.foam, 55, 17, 2, 3);
}

export function paintObject(
  ctx: Context,
  kind: ObjectKind,
  foreground = false,
  cell?: InteriorCell,
): void {
  switch (kind) {
    case "tree":
      paintTree(ctx, foreground);
      return;

    case "fountain":
      paintFountain(ctx);
      return;

    case "bench":
      shadow(ctx, 17, 26, 14, 4);
      for (const x of [5, 24]) {
        rect(ctx, P.ink, x, 7, 3, 20);
      }

      for (const y of [6, 11, 17, 21]) {
        outlinedBox(ctx, P.woodLight, 2, y, 28, 4);
        rect(ctx, P.wood, 3, y + 2, 26, 1);
      }

      rect(ctx, P.ink, 2, 15, 3, 7);
      rect(ctx, P.ink, 27, 15, 3, 7);
      return;

    case "lamp":
      shadow(ctx, 17, 58, 9, 3);
      rect(ctx, P.ink, 13, 17, 6, 40);
      rect(ctx, P.roof, 14, 18, 2, 36);
      outlinedBox(ctx, P.roofDark, 9, 54, 14, 5);
      outlinedBox(ctx, P.roofDark, 7, 9, 18, 16);
      rect(ctx, P.gold, 9, 11, 14, 11);
      rect(ctx, P.cream, 10, 12, 8, 8);
      rect(ctx, P.ink, 15, 10, 1, 13);
      outlinedBox(ctx, P.roof, 5, 7, 22, 4);
      outlinedBox(ctx, P.roofDark, 10, 4, 12, 4);
      outlinedBox(ctx, P.gold, 14, 1, 4, 5);
      return;

    case "door":
      outlinedBox(ctx, P.woodDark, 3, 3, 26, 36);
      rect(ctx, P.woodLight, 4, 4, 24, 2);
      rect(ctx, P.woodLight, 4, 6, 2, 30);
      outlinedBox(ctx, P.wood, 6, 6, 20, 31);
      outlinedBox(ctx, P.gold, 8, 8, 16, 15);
      rect(ctx, P.cream, 10, 10, 5, 5);
      rect(ctx, P.ink, 15, 9, 1, 13);
      rect(ctx, P.ink, 9, 15, 14, 1);
      outlinedBox(ctx, P.woodLight, 9, 25, 14, 8);
      rect(ctx, P.wood, 10, 30, 12, 2);
      outlinedBox(ctx, P.gold, 20, 23, 5, 5);
      rect(ctx, P.cream, 21, 24, 1, 1);
      outlinedBox(ctx, P.stoneDark, 1, 36, 30, 4);
      rect(ctx, P.stoneLight, 2, 37, 28, 1);
      return;

    case "sign":
      shadow(ctx, 16, 26, 7, 2);
      outlinedBox(ctx, P.wood, 13, 15, 6, 12);
      rect(ctx, P.woodLight, 15, 16, 1, 10);
      outlinedBox(ctx, P.wood, 5, 6, 22, 14);
      rect(ctx, P.cream, 7, 8, 18, 10);
      rect(ctx, P.woodDark, 9, 10, 13, 2);
      rect(ctx, P.woodDark, 9, 14, 9, 1);
      return;

    case "counter":
      paintCounter(ctx, cell);
      return;

    case "shelf":
      paintShelf(ctx);
      return;

    case "table":
      shadow(ctx, 17, 26, 14, 4);
      outlinedBox(ctx, P.wood, 5, 17, 4, 10);
      outlinedBox(ctx, P.wood, 23, 17, 4, 10);
      outlinedBox(ctx, P.wood, 2, 7, 28, 15);
      outlinedBox(ctx, P.woodLight, 2, 5, 28, 14);
      rect(ctx, P.wood, 3, 11, 26, 1);
      outlinedBox(ctx, P.cream, 10, 7, 10, 8);
      rect(ctx, P.roof, 12, 9, 6, 1);
      return;

    case "flowers":
      for (const [x, y] of [[7, 12], [16, 20], [24, 9], [9, 23]]) {
        const petals = x % 2 ? P.coral : P.cream;
        rect(ctx, P.leaf, x, y, 2, 6);
        rect(ctx, P.leaf, x - 2, y + 3, 4, 2);
        rect(ctx, P.ink, x - 2, y - 2, 6, 4);
        rect(ctx, P.ink, x - 1, y - 3, 4, 6);
        rect(ctx, petals, x - 1, y - 2, 4, 4);
        rect(ctx, petals, x - 2, y - 1, 6, 2);
        rect(ctx, P.gold, x, y - 1, 2, 2);
      }
      return;

    case "inlay":
      outlinedBox(ctx, P.stoneLight, 11, 11, 10, 10);
      rect(ctx, P.roof, 14, 14, 4, 4);
      return;

    case "stairs":
      rect(ctx, P.ink, 2, 2, 28, 28);

      for (let i = 0; i < 4; i += 1) {
        rect(ctx, P.stoneDark, 5 + i * 2, 22 - i * 5, 22 - i * 2, 4);
        rect(ctx, P.stoneLight, 5 + i * 2, 22 - i * 5, 22 - i * 2, 2);
      }
      return;

    case "exit":
      paintExit(ctx);
      return;

    case "marker":
    case "venue":
      shadow(ctx, 17, 25, 11, 4);
      outlinedBox(ctx, P.roofDark, 5, 6, 22, 19);
      outlinedBox(ctx, kind === "venue" ? P.mint : P.purple, 6, 7, 20, 16);
      rect(ctx, P.cream, 10, 11, 12, 3);
      rect(ctx, P.cream, 10, 16, 7, 2);
      return;
  }
}

/**
 * Uses the same 32 × 40 logical pixel grid, shoulder width, head
 * proportions and shoe baseline as the composed player.
 */
export function paintResident(
  ctx: Context,
  seed: number,
  reading: boolean,
): void {
  const coats = [
    "#bc5e50",
    "#825d94",
    "#397969",
    "#ad783c",
    "#476a92",
  ];

  const skins = [
    "#f5c6a0",
    "#c88d5a",
    "#96603a",
    "#f8e0c8",
    "#75452d",
  ];

  const hairColors = [
    "#493429",
    "#312d32",
    "#815539",
    "#58463e",
  ];

  const coat = coats[seed % coats.length];
  const face = skins[Math.floor(seed / 3) % skins.length];
  const hair = hairColors[Math.floor(seed / 7) % hairColors.length];
  const ink = "#282739";

  shadow(ctx, 16, 37, 10, 2);

  // Legs and shoes share the player's y=38 baseline.
  rect(ctx, ink, 9, 26, 14, 5);

  for (const x of [9, 17]) {
    rect(ctx, ink, x, 29, 6, 8);
    rect(ctx, "#344259", x + 1, 29, 4, 7);
    rect(ctx, "#302b35", x - 1, 35, 7, 3);
    rect(ctx, "#77778a", x + 1, 35, 4, 1);
  }

  rect(ctx, "#344259", 10, 27, 12, 3);

  // Coat, neckline and sleeves.
  rect(ctx, ink, 8, 18, 16, 11);
  rect(ctx, coat, 9, 19, 14, 9);
  rect(ctx, face, 13, 17, 6, 4);
  rect(ctx, "#e9dabc", 14, 20, 4, 2);
  rect(ctx, ink, 15, 22, 1, 6);
  rect(ctx, P.gold, 17, 24, 1, 1);

  for (const x of [5, 23]) {
    rect(ctx, ink, x, 20, 4, 9);
    rect(ctx, coat, x + 1, 21, 2, 6);

    if (!reading) {
      rect(ctx, face, x + 1, 27, 2, 2);
    }
  }

  // Stepped head silhouette and ears.
  rect(ctx, ink, 9, 4, 14, 14);
  rect(ctx, ink, 8, 6, 16, 10);
  rect(ctx, face, 9, 6, 14, 10);
  rect(ctx, face, 10, 15, 12, 2);

  for (const x of [7, 23]) {
    rect(ctx, ink, x, 11, 2, 4);
    rect(ctx, face, x === 7 ? 8 : 23, 12, 1, 2);
  }

  rect(ctx, ink, 10, 2, 12, 6);
  rect(ctx, hair, 10, 3, 12, 4);
  rect(ctx, hair, 9, 5, 2, 5);
  rect(ctx, hair, 21, 5, 2, 5);
  rect(ctx, hair, 11, 6, 4, 2);

  if (seed % 3 === 0) {
    rect(ctx, hair, 8, 5, 2, 5);
    rect(ctx, hair, 22, 5, 2, 5);
    rect(ctx, hair, 12, 2, 4, 2);
  }

  for (const x of [11, 19]) {
    rect(ctx, ink, x, reading ? 11 : 10, 2, 3);
    rect(ctx, "#fff9eb", x, reading ? 11 : 10, 1, 1);
  }

  rect(ctx, "#8b4d43", 14, 15, 4, 1);

  if (!reading) return;

  // Bent sleeves bring both hands down to the book at waist height.
  rect(ctx, ink, 6, 24, 6, 6);
  rect(ctx, ink, 20, 24, 6, 6);
  rect(ctx, coat, 7, 25, 4, 4);
  rect(ctx, coat, 21, 25, 4, 4);

  const cover = "#593342";
  const coverEdge = "#914850";
  const gutter = "#805748";
  const pageLeft = "#f4dfa9";
  const pageRight = "#fff4d2";
  const print = "#957957";

  // The cover steps down toward the spine on both sides.
  // Leave the notch above the gutter open against the coat.
  rect(ctx, cover, 8, 22, 4, 7);
  rect(ctx, cover, 12, 23, 3, 7);
  rect(ctx, cover, 15, 25, 2, 7);
  rect(ctx, cover, 17, 23, 3, 7);
  rect(ctx, cover, 20, 22, 4, 7);

  // A visible lower binding follows the V of the open pages.
  rect(ctx, coverEdge, 9, 28, 3, 1);
  rect(ctx, coverEdge, 12, 29, 3, 1);
  rect(ctx, coverEdge, 15, 30, 2, 1);
  rect(ctx, coverEdge, 17, 29, 3, 1);
  rect(ctx, coverEdge, 20, 28, 3, 1);

  // Two separately lit pages, rising toward their outer corners.
  rect(ctx, pageLeft, 9, 22, 3, 6);
  rect(ctx, pageLeft, 12, 23, 2, 6);
  rect(ctx, "#ddbf88", 14, 24, 1, 5);

  rect(ctx, pageRight, 20, 22, 3, 6);
  rect(ctx, pageRight, 18, 23, 2, 6);
  rect(ctx, "#eed7a4", 17, 24, 1, 5);

  // Keep the fold two logical pixels wide so it survives downscaling.
  rect(ctx, gutter, 15, 25, 2, 5);
  rect(ctx, cover, 15, 29, 2, 2);

  // Short, separate lines of print reinforce the two-page spread.
  rect(ctx, print, 10, 24, 3, 1);
  rect(ctx, print, 11, 26, 2, 1);
  rect(ctx, print, 19, 24, 3, 1);
  rect(ctx, print, 19, 26, 2, 1);

  // Fingers curl around the lower outer corners, leaving the fold clear.
  rect(ctx, ink, 6, 26, 4, 4);
  rect(ctx, ink, 22, 26, 4, 4);
  rect(ctx, face, 7, 27, 3, 2);
  rect(ctx, face, 22, 27, 3, 2);
  rect(ctx, face, 9, 26, 1, 2);
  rect(ctx, face, 22, 26, 1, 2);
}
