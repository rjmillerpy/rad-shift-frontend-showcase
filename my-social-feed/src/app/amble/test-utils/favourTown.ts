import { deriveCollisionFromGround, makeGrid } from "../data/maps/mapBuilder";
import { MapManifestSchema, type InteriorMap } from "../data/schema";
import { TILE_IDS } from "../data/tileset";
import type { Town } from "../data/townTypes";

const tile = (tileX: number, tileY: number) => ({ tileX, tileY });

function openMap(id: string, size: number) {
  const ground = makeGrid(size, size, TILE_IDS.SIDEWALK);
  return MapManifestSchema.parse({
    id,
    width: size,
    height: size,
    tileWidth: 32,
    tileHeight: 32,
    cameraBounds: { x: 0, y: 0, width: size * 32, height: size * 32 },
    layers: { ground, collision: deriveCollisionFromGround(ground) },
    entities: [],
  });
}

export const room = {
  ...openMap("fixture-cafe", 8),
  exitTile: tile(4, 6),
  entryFacing: "north",
  staircases: [],
  entities: [
    { id: "fixture-counter", type: "npc", position: tile(3, 2) },
  ],
} as InteriorMap;

export const TOWN: Town = {
  map: {
    ...openMap("fixture-town", 20),
    entities: [
      {
        id: "fixture-shop",
        type: "building",
        position: tile(16, 2),
        interiorMapId: room.id,
      },
    ],
  },
  arrival: tile(2, 2),
  fountain: tile(2, 16),
  mapLabels: [],
  streetAt: () => "Main Street",
  parkBounds: null,
  interiors: { [room.id]: room },
  stubPosts: {},
  venues: [
    {
      entityId: "fixture-counter",
      mode: "radio",
      speaker: "Barista",
      line: "Coffee?",
      action: "Listen",
    },
  ],
  feedSlots: {},
  detective: null,
};
