import { TILE_IDS, type TileId } from "../data/tileset";

type Grid = readonly (readonly number[])[];
export type Bounds = readonly [west: number, north: number, east: number, south: number];

/** What edge drawing needs from the outdoor map being painted. */
export type StreetMap = {
  ground: Grid;
  buildingBlocks?: readonly Bounds[];
};

/** The building block covering a tile, if any. */
export function blockAt(
  blocks: readonly Bounds[] | undefined,
  col: number,
  row: number,
): Bounds | undefined {
  return blocks?.find(([west, north, east, south]) =>
    col >= west && col <= east && row >= north && row <= south,
  );
}

/** Inclusive building bounds, preferring the authored footprint. */
export function buildingBounds(
  street: StreetMap,
  col: number,
  row: number,
): Bounds | undefined {
  const { ground, buildingBlocks } = street;
  const building = (tile: number | undefined) =>
    tile === TILE_IDS.BUILDING_COMMERCIAL ||
    tile === TILE_IDS.BUILDING_RESIDENTIAL ||
    tile === TILE_IDS.BUILDING_MUNICIPAL;

  const block = blockAt(buildingBlocks, col, row);
  if (block) return block;

  // Some entrances are anchored on the approach immediately south.
  if (!building(ground[row]?.[col])) {
    row -= 1;
    const above = blockAt(buildingBlocks, col, row);
    if (above) return above;
    if (!building(ground[row]?.[col])) return;
  }

  const tile = ground[row][col];
  const same = (x: number, y: number) => ground[y]?.[x] === tile;
  let north = row;
  let south = row;
  while (same(col, north - 1)) north -= 1;
  while (same(col, south + 1)) south += 1;

  // Only include columns that span the entire inferred footprint.
  const fullColumn = (x: number) => {
    for (let y = north; y <= south; y += 1) {
      if (!same(x, y)) return false;
    }
    return true;
  };
  let west = col;
  let east = col;
  while (fullColumn(west - 1)) west -= 1;
  while (fullColumn(east + 1)) east += 1;
  return [west, north, east, south];
}

/** Fit a bottom-centred Phaser text object, including its padding. */
export function roofLabel(
  [west, north, east, south]: Bounds,
  tileWidth: number,
  tileHeight: number,
  width: number,
  height: number,
) {
  const roofWidth = (east - west + 1) * tileWidth;
  const roofHeight = north === south ? 7 : (south - north) * tileHeight;
  const scale = Math.min(
    1,
    (roofWidth - 4) / Math.max(1, width),
    (roofHeight - 2) / Math.max(1, height),
  );
  const x = west * tileWidth + roofWidth / 2;
  const y = north * tileHeight + (roofHeight + height * scale) / 2;
  return { x, y, scale };
}

type Cut = { dx: number; dy: number; outside: TileId };

// Track and train tiles have a grass ground pass beneath their sprites.
function surface(tile: number | undefined): number | undefined {
  if (tile === TILE_IDS.TRAIN_TRACK ||
      tile === TILE_IDS.TRAIN ||
      tile === TILE_IDS.TRAIN_BLUE) return TILE_IDS.GRASS;
  return tile;
}

export function streetCut(grid: Grid, x: number, y: number): Cut | undefined {
  const tile = grid[y]?.[x];
  if (tile !== TILE_IDS.ROAD && tile !== TILE_IDS.SIDEWALK) return;

  // Only the inner material gives up a triangle. Cutting both sides
  // would reverse the step in the next cell and leave a sawtooth.
  for (const dx of [-1, 1]) {
    const outside = surface(grid[y]?.[x + dx]);
    if (outside !== TILE_IDS.GRASS &&
        !(tile === TILE_IDS.ROAD && outside === TILE_IDS.SIDEWALK)) continue;
    for (const dy of [-1, 1]) {
      if (surface(grid[y + dy]?.[x]) !== outside) continue;

      // Either diagonal along the edge can continue the inner surface.
      // The next corner may meet a junction or a different material.
      if (grid[y - dy]?.[x + dx] === tile ||
          grid[y + dy]?.[x - dx] === tile) {
        return { dx, dy, outside };
      }
    }
  }
}

export function paintCut(
  cut: Cut,
  size: number,
  span: (x: number, y: number, width: number, edge: number) => void,
): void {
  for (let y = 0; y < size; y += 1) {
    const width = cut.dy < 0 ? size - 1 - y : y;
    const x = cut.dx < 0 ? 0 : size - width;
    span(x, y, width, cut.dx < 0 ? width : x - 1);
  }
}
