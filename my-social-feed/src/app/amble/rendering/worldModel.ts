import type {
  EntityAnchor,
  InteriorMap,
  MapManifest,
  TilePosition,
} from "../data/schema";
import type { Town } from "../data/townTypes";
import { TILE_IDS, TILE_SIZE_PX, type TileId } from "../data/tileset";

export type WorldMap = MapManifest | InteriorMap;
export type RendererMode = "legacy" | "layered";

export const WORLD_RENDERER: RendererMode = "layered";

export const DEPTH = {
  ground: 0,
  detail: 1,
  objects: 4,
  characters: 10,
  canopy: 25,
  train: 27,
  labels: 29,
  guidance: 31,
  selection: 33,
  arrow: 34,
} as const;

export type StaticLayer =
  | "ground"
  | "detail"
  | "objects"
  | "canopy"
  | "train";

export const STATIC_LAYERS: readonly StaticLayer[] = [
  "ground",
  "detail",
  "objects",
  "canopy",
  "train",
];

export const TILE_ART: Record<TileId, string> = {
  [TILE_IDS.GRASS]: "grass",
  [TILE_IDS.SIDEWALK]: "paving",
  [TILE_IDS.ROAD]: "road",
  [TILE_IDS.CROSSWALK]: "crosswalk",
  [TILE_IDS.BUILDING_COMMERCIAL]: "brick",
  [TILE_IDS.BUILDING_RESIDENTIAL]: "timber",
  [TILE_IDS.PARK_PATH]: "gravel",
  [TILE_IDS.TRAIN_PLATFORM]: "platform",
  [TILE_IDS.WATER]: "water",
  [TILE_IDS.FENCE]: "wood",
  [TILE_IDS.TRAIN_TRACK]: "track",
  [TILE_IDS.TRAIN]: "train",
  [TILE_IDS.TRAIN_BLUE]: "train-blue",
  [TILE_IDS.BUILDING_MUNICIPAL]: "stone",
};

export type ObjectKind =
  | "tree"
  | "bench"
  | "lamp"
  | "counter"
  | "shelf"
  | "table"
  | "fountain"
  | "door"
  | "sign"
  | "marker"
  | "venue"
  | "exit"
  | "stairs"
  | "flowers"
  | "inlay";

export type Visual =
  | { kind: "placeholder"; id: ObjectKind }
  | { kind: "sprite"; atlas: string; frame: string };

export type ObjectDefinition = {
  /** Occupied map cells relative to the placement tile. */
  footprint: {
    left: number;
    top: number;
    width: number;
    height: number;
  };

  /** Pixel origin in the visual, positioned at the placement tile centre. */
  anchor: { x: number; y: number };

  /** Untrimmed artwork dimensions, independent of the footprint. */
  size: { width: number; height: number };

  layer: StaticLayer;

  /**
   * An assertion about existing collision, never a movement instruction.
   * Inherit permits either value in the authored grid.
   */
  collision: "inherit" | "blocked" | "walkable";

  visual: Visual;

  /** Optional second pass using the same origin and dimensions. */
  foreground?: Visual;
};

function definition(
  id: ObjectKind,
  width: number,
  height: number,
  anchorX: number,
  anchorY: number,
  options: Partial<Omit<ObjectDefinition, "size" | "anchor" | "visual">> = {},
): ObjectDefinition {
  return {
    footprint: { left: 0, top: 0, width: 1, height: 1 },
    anchor: { x: anchorX, y: anchorY },
    size: { width, height },
    layer: "objects",
    collision: "inherit",
    visual: { kind: "placeholder", id },
    ...options,
  };
}

export const OBJECTS: Readonly<Record<ObjectKind, ObjectDefinition>> = {
  tree: definition("tree", 64, 80, 32, 64, {
    foreground: { kind: "placeholder", id: "tree" },
  }),
  bench: definition("bench", 32, 32, 16, 16),
  lamp: definition("lamp", 32, 64, 16, 48),
  counter: definition("counter", 32, 32, 16, 16, {
    collision: "blocked",
  }),
  shelf: definition("shelf", 32, 48, 16, 32),
  table: definition("table", 32, 32, 16, 16),
  fountain: definition("fountain", 96, 96, 48, 48, {
    footprint: { left: -1, top: -1, width: 3, height: 3 },
    collision: "blocked",
  }),
  door: definition("door", 32, 40, 16, 24),
  sign: definition("sign", 32, 32, 16, 16),
  marker: definition("marker", 32, 32, 16, 16),
  venue: definition("venue", 32, 32, 16, 16),
  exit: definition("exit", 32, 32, 16, 16),
  stairs: definition("stairs", 32, 32, 16, 16),
  flowers: definition("flowers", 32, 32, 16, 16, {
    layer: "detail",
    collision: "walkable",
  }),
  inlay: definition("inlay", 32, 32, 16, 16, {
    layer: "detail",
    collision: "walkable",
  }),
};

export type Placement = {
  kind: ObjectKind;
  position: TilePosition;
  entityId?: string;
};

export type WorldPlan = {
  renderer: RendererMode;
  map: WorldMap;
  objects: readonly Placement[];
  residents: readonly EntityAnchor[];
};

/** Every person in town, the player included, is drawn at this size, with feet this far below their centre. */
export const CHARACTER_WIDTH = 25.6;
export const CHARACTER_HEIGHT = 32;
export const CHARACTER_FEET_OFFSET = 14.4;

export function characterDepth(feetY: number, worldHeight: number): number {
  const fraction = Math.max(0, Math.min(1, feetY / Math.max(1, worldHeight)));
  return DEPTH.characters + fraction * 14;
}

export function footprintCells(
  placement: Placement,
  definitionOverride?: ObjectDefinition,
): TilePosition[] {
  const spec = definitionOverride ?? OBJECTS[placement.kind];
  const cells: TilePosition[] = [];

  for (let y = 0; y < spec.footprint.height; y += 1) {
    for (let x = 0; x < spec.footprint.width; x += 1) {
      cells.push({
        tileX: placement.position.tileX + spec.footprint.left + x,
        tileY: placement.position.tileY + spec.footprint.top + y,
      });
    }
  }

  return cells;
}

export function fitsFootprint(map: WorldMap, placement: Placement): boolean {
  const policy = OBJECTS[placement.kind].collision;

  return footprintCells(placement).every(({ tileX, tileY }) => {
    if (
      tileX < 0 || tileX >= map.width ||
      tileY < 0 || tileY >= map.height
    ) return false;

    const cell = map.layers.collision[tileY]?.[tileX];

    return (cell === 0 || cell === 1) && (
      policy === "inherit" ||
      (policy === "blocked" && cell === 1) ||
      (policy === "walkable" && cell === 0)
    );
  });
}

function inside(map: WorldMap, position: TilePosition): boolean {
  return Number.isInteger(position.tileX) &&
    Number.isInteger(position.tileY) &&
    position.tileX >= 0 &&
    position.tileX < map.width &&
    position.tileY >= 0 &&
    position.tileY < map.height;
}

export function supportsLayeredMap(map: WorldMap): boolean {
  if (
    map.tileWidth !== TILE_SIZE_PX ||
    map.tileHeight !== TILE_SIZE_PX ||
    map.width <= 0 ||
    map.height <= 0 ||
    map.layers.decoration !== undefined ||
    map.layers.ground.length !== map.height ||
    map.layers.collision.length !== map.height
  ) return false;

  if ("tilesetRefs" in map && map.tilesetRefs.length > 0) return false;

  for (let y = 0; y < map.height; y += 1) {
    const ground = map.layers.ground[y];
    const collision = map.layers.collision[y];

    if (
      ground?.length !== map.width ||
      collision?.length !== map.width
    ) return false;

    for (let x = 0; x < map.width; x += 1) {
      if (!Object.prototype.hasOwnProperty.call(TILE_ART, ground[x])) {
        return false;
      }

      if (collision[x] !== 0 && collision[x] !== 1) return false;
    }
  }

  if (!map.entities.every((entity) => inside(map, entity.position))) {
    return false;
  }

  if ("exitTile" in map) {
    if (!inside(map, map.exitTile)) return false;

    if (!(map.staircases ?? []).every((stair) => inside(map, stair))) {
      return false;
    }
  }

  return true;
}

function objectKind(anchor: EntityAnchor, isVenue: boolean): ObjectKind {
  if (anchor.interiorMapId) return "door";
  if (anchor.type === "sign") return "sign";

  const tokens = anchor.id.split("-");

  if (tokens.includes("bench")) return "bench";
  if (tokens.includes("tree")) return "tree";
  if (tokens.includes("lamp")) return "lamp";

  if (
    tokens.includes("shelf") ||
    tokens.includes("bookshelf") ||
    tokens.includes("rack")
  ) return "shelf";

  if (tokens.includes("table") || tokens.includes("desk")) return "table";

  return isVenue ? "venue" : "marker";
}

function sameCell(a: TilePosition, b: TilePosition): boolean {
  return a.tileX === b.tileX && a.tileY === b.tileY;
}

/**
 * This pass decorates the existing plaza without authoring new entities.
 * Positions are local to the town-supplied fountain or arrival.
 */
function addArrivalDetails(
  town: Town,
  map: WorldMap,
  objects: Placement[],
): void {
  if ("exitTile" in map || map.id !== town.map.id) return;

  const centre = town.fountain ?? town.arrival;

  if (town.fountain) {
    const fountain: Placement = {
      kind: "fountain",
      position: town.fountain,
    };

    if (
      fitsFootprint(map, fountain) &&
      footprintCells(fountain).every(({ tileX, tileY }) =>
        map.layers.ground[tileY][tileX] === TILE_IDS.WATER,
      )
    ) {
      objects.push(fountain);
    }
  }

  const occupied = new Set(
    map.entities.map(({ position }) =>
      `${position.tileX},${position.tileY}`,
    ),
  );

  function place(kind: ObjectKind, dx: number, dy: number): void {
    const position = {
      tileX: centre.tileX + dx,
      tileY: centre.tileY + dy,
    };

    const placement = { kind, position };
    const key = `${position.tileX},${position.tileY}`;

    if (
      !inside(map, position) ||
      occupied.has(key) ||
      sameCell(position, town.arrival) ||
      !fitsFootprint(map, placement)
    ) return;

    const tile = map.layers.ground[position.tileY][position.tileX];

    if (kind === "inlay") {
      if (tile !== TILE_IDS.SIDEWALK) return;
    } else if (tile !== TILE_IDS.GRASS) {
      return;
    }

    objects.push(placement);
    occupied.add(key);
  }

  if (town.fountain) {
    for (const [x, y] of [
      [-4, -2], [-4, 1], [-3, 3], [3, 3],
      [4, 1], [5, -1], [1, -4], [-2, -4],
    ]) place("flowers", x, y);

    for (const [x, y] of [
      [-2, -2], [2, -2], [-2, 2], [2, 2],
    ]) place("inlay", x, y);

    place("lamp", -3, 1);
    place("lamp", 3, 1);
    place("tree", -5, 2);
    place("tree", 5, -2);
  } else {
    for (const [x, y] of [
      [-2, -1], [-3, -2], [3, -1], [4, -1],
    ]) place("flowers", x, y);

    place("lamp", -1, -1);
    place("tree", -4, -2);
  }
}

export function buildWorldPlan(
  map: WorldMap,
  town: Town,
  requested: RendererMode = WORLD_RENDERER,
): WorldPlan {
  const legacy: WorldPlan = {
    renderer: "legacy",
    map,
    objects: [],
    residents: [],
  };

  if (requested === "legacy" || !supportsLayeredMap(map)) return legacy;

  const objects: Placement[] = [];
  const residents: EntityAnchor[] = [];
  const venues = new Set(town.venues.map((venue) => venue.entityId));

  addArrivalDetails(town, map, objects);

  if ("exitTile" in map) {
    // Existing fence cells represent modular furniture in authored rooms.
    for (let y = 1; y < map.height - 1; y += 1) {
      for (let x = 1; x < map.width - 1; x += 1) {
        if (
          map.layers.ground[y][x] === TILE_IDS.FENCE &&
          map.layers.collision[y][x] === 1
        ) {
          objects.push({
            kind: "counter",
            position: { tileX: x, tileY: y },
          });
        }
      }
    }
  }

  for (const anchor of map.entities) {
    if (anchor.type === "npc" && !anchor.interiorMapId) {
      residents.push(anchor);
      continue;
    }

    objects.push({
      kind: objectKind(anchor, venues.has(anchor.id)),
      position: anchor.position,
      entityId: anchor.id,
    });
  }

  if ("exitTile" in map) {
    const stairs = map.staircases ?? [];

    if (!stairs.some((stair) => sameCell(stair, map.exitTile))) {
      objects.push({ kind: "exit", position: map.exitTile });
    }

    for (const stair of stairs) {
      objects.push({ kind: "stairs", position: stair });
    }
  }

  if (!objects.every((object) => fitsFootprint(map, object))) return legacy;

  return {
    renderer: "layered",
    map,
    objects,
    residents,
  };
}
