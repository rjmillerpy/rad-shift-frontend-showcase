import { TILE_IDS, type TileId } from "../data/tileset";
import type { ObjectKind, StaticLayer } from "./worldModel";
import {
  paintCounter,
  paintExit,
  paintInteriorTile,
  paintShelf,
  type InteriorCell,
} from "./interiorArt";

type Context = CanvasRenderingContext2D;

export const PALETTE = {
  ink: "#293b40",
  shadow: "#344951",
  grass: "#91be86",
  grassLight: "#a7ce92",
  grassDark: "#649b72",
  leaf: "#438665",
  leafLight: "#77ad70",
  leafDark: "#315f53",
  stone: "#ddd1b4",
  stoneLight: "#f4e8ca",
  stoneDark: "#a49a85",
  paving: "#d9d4c4",
  seam: "#b9b6a7",
  road: "#717881",
  roadLight: "#828992",
  brick: "#b66e57",
  brickDark: "#8a5145",
  wood: "#986346",
  woodLight: "#cb9062",
  woodDark: "#674736",
  roof: "#557379",
  roofLight: "#729196",
  water: "#539fb4",
  waterDark: "#347b98",
  waterLight: "#a9e3e2",
  foam: "#e3f8e9",
  gold: "#f3c76f",
  cream: "#fff1ce",
  coral: "#e9826b",
  mint: "#72c5ac",
  purple: "#a38abc",
} as const;

const P = PALETTE;

function rect(
  ctx: Context,
  color: string,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, width, height);
}

function ellipse(
  ctx: Context,
  color: string,
  x: number,
  y: number,
  radiusX: number,
  radiusY: number,
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, radiusX, radiusY, 0, 0, Math.PI * 2);
  ctx.fill();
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
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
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

export function paintTile(
  ctx: Context,
  tile: TileId,
  layer: StaticLayer,
  col: number,
  row: number,
  outdoors: boolean,
  exposedSouth: boolean,
  cell?: InteriorCell,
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
        rect(ctx, "#aa8063", 0, 0, 32, 32);
        return;

      case TILE_IDS.BUILDING_MUNICIPAL:
        rect(ctx, P.stone, 0, 0, 32, 32);
        return;

      case TILE_IDS.PARK_PATH:
        rect(ctx, "#d1ba89", 0, 0, 32, 32);
        return;

      case TILE_IDS.WATER:
        rect(ctx, P.water, 0, 0, 32, 32);
        return;

      case TILE_IDS.FENCE:
        rect(ctx, P.wood, 0, 0, 32, 32);
        return;

      case TILE_IDS.TRAIN_PLATFORM:
        rect(ctx, "#93999a", 0, 0, 32, 32);
        return;

      case TILE_IDS.TRAIN_TRACK:
      case TILE_IDS.TRAIN:
      case TILE_IDS.TRAIN_BLUE:
        rect(ctx, "#9cae89", 0, 0, 32, 32);
        return;
    }
  }

  if (layer === "detail") {
    switch (tile) {
      case TILE_IDS.GRASS: {
        if (variant > 7) return;

        const x = 4 + (variant * 7) % 21;
        const y = 5 + (variant * 11) % 20;

        rect(ctx, P.grassDark, x, y, 2, 3);
        rect(ctx, P.grassDark, x + 3, y - 2, 2, 4);
        rect(ctx, P.grassLight, x + 1, y - 1, 2, 2);

        if (variant === 0) {
          rect(ctx, P.grassLight, 21, 23, 4, 2);
          rect(ctx, P.grassDark, 24, 21, 2, 2);
        }
        return;
      }

      case TILE_IDS.SIDEWALK:
        rect(ctx, P.seam, 0, 0, 32, 1);
        rect(ctx, P.seam, 0, 0, 1, 32);
        rect(ctx, P.stoneLight, 1, 1, 30, 1);
        rect(ctx, "#c9c5b6", 15, 0, 1, 32);
        rect(ctx, "#c9c5b6", 0, 15, 32, 1);

        if (variant < 3) rect(ctx, P.seam, 6 + variant, 23, 3, 1);
        return;

      case TILE_IDS.ROAD:
        if (variant < 6) {
          rect(ctx, P.roadLight, 4 + variant * 3, 7, 3, 1);
          rect(ctx, "#656c76", 19, 20 + variant, 4, 1);
        }
        return;

      case TILE_IDS.CROSSWALK:
        for (let x = 2; x < 32; x += 8) {
          rect(ctx, P.stoneLight, x, 2, 4, 28);
        }
        return;

      case TILE_IDS.PARK_PATH:
        rect(ctx, "#bca476", 3 + variant, 9, 3, 2);
        rect(ctx, "#ead2a1", 17, 21, 5, 2);
        return;

      case TILE_IDS.WATER:
        rect(ctx, P.waterLight, 4 + variant % 5, 8, 10, 2);
        rect(ctx, P.waterLight, 19, 22, 8, 1);
        rect(ctx, P.waterDark, 7, 25, 6, 1);
        return;

      case TILE_IDS.TRAIN_PLATFORM:
        rect(ctx, "#727d81", 0, 0, 32, 1);
        rect(ctx, "#727d81", 0, 0, 1, 32);
        rect(ctx, P.gold, 0, 26, 32, 3);
        return;

      case TILE_IDS.FENCE:
        rect(ctx, P.woodDark, 0, 0, 32, 3);
        rect(ctx, P.woodLight, 0, 4, 32, 2);
        for (let x = 3; x < 32; x += 8) {
          rect(ctx, P.woodDark, x, 6, 1, 26);
        }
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
            rect(ctx, dark, y % 16 === 0 ? 8 : 24, y, 1, 8);
          }
        }

        if (exposedSouth) {
          rect(ctx, P.ink, 5, 7, 22, 18);
          rect(ctx, "#8ab4be", 7, 9, 18, 13);
          rect(ctx, "#bbe0d8", 8, 10, 7, 2);
          rect(ctx, P.ink, 15, 9, 2, 14);
          rect(ctx, P.stoneLight, 4, 24, 24, 2);
          rect(ctx, dark, 0, 29, 32, 3);
        }
        return;
      }

      default:
        return;
    }
  }

  if (layer === "canopy") {
    if (tile === TILE_IDS.TRAIN_TRACK) {
      ctx.save();
      ctx.globalAlpha = 0.55;
      rect(ctx, "#615749", 0, 0, 32, 32);

      for (const offset of [-5, 5]) {
        line(ctx, "#2f3539", offset, -offset, 32 + offset, 32 - offset, 3);
        line(ctx, "#b6b2a0", offset, -offset, 32 + offset, 32 - offset, 1);
      }

      for (const offset of [5, 16, 27]) {
        line(ctx, P.woodDark, offset - 7, offset + 7, offset + 7, offset - 7, 3);
      }

      ctx.restore();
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
        rect(ctx, "#435d65", 0, y, 32, 2);
        rect(ctx, P.roofLight, 0, y + 2, 32, 1);
        rect(ctx, "#48656b", y % 16 === 0 ? 8 : 24, y + 2, 1, 6);
      }
    }
    return;
  }

  if (
    layer === "train" &&
    (tile === TILE_IDS.TRAIN || tile === TILE_IDS.TRAIN_BLUE)
  ) {
    rect(ctx, "#adb9bf", 0, 0, 32, 32);
    rect(ctx, "#dce4e4", 0, 0, 32, 4);
    rect(ctx, "#62727e", 0, 28, 32, 4);

    if (tile === TILE_IDS.TRAIN_BLUE) {
      rect(ctx, "#397db6", 0, 7, 32, 18);
      rect(ctx, "#243e55", 4, 9, 10, 10);
      rect(ctx, "#243e55", 18, 9, 10, 10);
      rect(ctx, "#a3d5df", 5, 10, 8, 2);
      rect(ctx, "#a3d5df", 19, 10, 8, 2);
    }
  }
}

function paintTree(ctx: Context, foreground: boolean): void {
  if (!foreground) {
    shadow(ctx, 34, 69, 23, 7);
    rect(ctx, P.woodDark, 25, 33, 14, 37);
    rect(ctx, P.wood, 27, 34, 9, 35);
    rect(ctx, P.woodLight, 28, 42, 3, 23);
    rect(ctx, P.woodDark, 21, 67, 22, 4);
    rect(ctx, P.wood, 23, 66, 17, 3);
    return;
  }

  for (const [x, y, radius] of [
    [20, 32, 17], [43, 31, 18], [32, 20, 18], [31, 38, 18],
  ]) {
    ellipse(ctx, P.leafDark, x, y, radius, radius - 3);
  }

  for (const [x, y, radius] of [
    [18, 28, 15], [43, 26, 16], [31, 17, 15], [31, 34, 15],
  ]) {
    ellipse(ctx, P.leaf, x, y, radius, radius - 3);
  }

  ellipse(ctx, P.leafLight, 24, 15, 11, 7);
  ellipse(ctx, P.leafLight, 13, 26, 8, 6);
  ellipse(ctx, P.leafLight, 39, 20, 8, 5);

  for (const [x, y] of [[13, 22], [24, 10], [33, 30], [45, 17]]) {
    rect(ctx, P.grassLight, x, y, 4, 2);
  }
}

function paintFountain(ctx: Context): void {
  rect(ctx, P.stoneDark, 4, 0, 88, 96);
  rect(ctx, P.stoneDark, 0, 4, 96, 88);
  rect(ctx, P.stoneLight, 5, 2, 86, 91);
  rect(ctx, P.stoneLight, 2, 5, 92, 85);

  rect(ctx, P.waterDark, 7, 7, 82, 82);
  rect(ctx, P.water, 9, 10, 78, 76);

  for (let i = 0; i < 5; i += 1) {
    const offset = 12 + i * 17;
    rect(ctx, P.stoneDark, offset, 2, 1, 5);
    rect(ctx, P.stoneDark, offset, 89, 1, 4);
    rect(ctx, P.stoneDark, 2, offset, 5, 1);
    rect(ctx, P.stoneDark, 89, offset, 5, 1);
  }

  for (const [x, y, width] of [
    [12, 18, 15], [64, 26, 12], [15, 66, 16],
    [62, 75, 13], [33, 79, 9], [17, 36, 8],
  ]) {
    rect(ctx, P.waterLight, x, y, width, 2);
  }

  shadow(ctx, 50, 61, 29, 12);
  ellipse(ctx, P.stoneDark, 48, 57, 26, 13);
  ellipse(ctx, P.stoneLight, 48, 53, 26, 12);
  ellipse(ctx, P.waterDark, 48, 52, 22, 9);
  ellipse(ctx, P.water, 48, 51, 20, 7);

  rect(ctx, P.stoneDark, 42, 31, 12, 23);
  rect(ctx, P.stoneLight, 43, 31, 8, 21);
  rect(ctx, P.cream, 44, 32, 3, 19);

  ellipse(ctx, P.stoneDark, 48, 32, 15, 7);
  ellipse(ctx, P.stoneLight, 48, 29, 15, 6);
  ellipse(ctx, P.waterDark, 48, 28, 12, 4);
  ellipse(ctx, P.waterLight, 48, 27, 10, 3);

  for (const side of [-1, 1]) {
    ctx.strokeStyle = P.foam;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(48 + side * 5, 28);
    ctx.quadraticCurveTo(48 + side * 19, 31, 48 + side * 17, 51);
    ctx.stroke();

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
        rect(ctx, P.woodDark, 2, y, 28, 4);
        rect(ctx, P.woodLight, 3, y, 26, 2);
      }

      rect(ctx, P.ink, 2, 15, 3, 7);
      rect(ctx, P.ink, 27, 15, 3, 7);
      return;

    case "lamp":
      shadow(ctx, 17, 58, 9, 3);
      rect(ctx, P.ink, 13, 17, 6, 40);
      rect(ctx, "#617678", 14, 18, 2, 36);
      rect(ctx, P.ink, 9, 54, 14, 5);
      rect(ctx, P.ink, 7, 9, 18, 16);
      rect(ctx, P.gold, 9, 11, 14, 11);
      rect(ctx, P.cream, 10, 12, 8, 8);
      rect(ctx, P.ink, 15, 10, 2, 13);
      rect(ctx, P.ink, 5, 7, 22, 4);
      rect(ctx, P.ink, 10, 4, 12, 4);
      rect(ctx, P.gold, 15, 1, 2, 4);
      return;

    case "door":
      rect(ctx, P.ink, 3, 3, 26, 36);
      rect(ctx, P.woodDark, 5, 5, 22, 32);
      rect(ctx, P.wood, 7, 7, 18, 28);
      rect(ctx, P.gold, 9, 9, 14, 13);
      rect(ctx, P.cream, 10, 10, 5, 5);
      rect(ctx, P.woodDark, 15, 9, 2, 13);
      rect(ctx, P.woodDark, 9, 15, 14, 2);
      rect(ctx, P.woodDark, 9, 25, 14, 8);
      rect(ctx, P.woodLight, 10, 26, 12, 5);
      rect(ctx, P.gold, 21, 24, 3, 3);
      rect(ctx, P.stoneDark, 1, 36, 30, 4);
      rect(ctx, P.stoneLight, 1, 36, 30, 2);
      return;

    case "sign":
      shadow(ctx, 16, 26, 7, 2);
      rect(ctx, P.woodDark, 14, 15, 4, 12);
      rect(ctx, P.woodLight, 15, 16, 1, 10);
      rect(ctx, P.woodDark, 5, 6, 22, 14);
      rect(ctx, P.cream, 7, 8, 18, 10);
      rect(ctx, P.wood, 9, 10, 13, 2);
      rect(ctx, P.wood, 9, 14, 9, 1);
      return;

    case "counter":
      paintCounter(ctx, cell);
      return;

    case "shelf":
      paintShelf(ctx);
      return;

    case "table":
      shadow(ctx, 17, 26, 14, 4);
      rect(ctx, P.woodDark, 5, 17, 4, 10);
      rect(ctx, P.woodDark, 23, 17, 4, 10);
      rect(ctx, P.woodDark, 2, 7, 28, 15);
      rect(ctx, P.woodLight, 2, 5, 28, 14);
      rect(ctx, P.wood, 3, 11, 26, 1);
      rect(ctx, P.cream, 10, 7, 10, 8);
      rect(ctx, P.roof, 12, 9, 6, 1);
      return;

    case "flowers":
      for (const [x, y] of [[7, 12], [16, 20], [24, 9], [9, 23]]) {
        rect(ctx, P.leaf, x, y, 2, 5);
        rect(ctx, P.leaf, x - 2, y + 2, 4, 2);
        rect(ctx, x % 2 ? P.coral : P.cream, x - 2, y - 2, 6, 4);
        rect(ctx, P.gold, x, y - 1, 2, 2);
      }
      return;

    case "inlay":
      rect(ctx, P.stoneDark, 11, 11, 10, 10);
      rect(ctx, P.stoneLight, 12, 12, 8, 8);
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
      rect(ctx, P.ink, 5, 6, 22, 19);
      rect(ctx, kind === "venue" ? P.mint : P.purple, 7, 8, 18, 14);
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
