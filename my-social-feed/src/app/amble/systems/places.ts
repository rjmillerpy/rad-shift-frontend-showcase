import type {
  EntityAnchor,
  InteriorMap,
  MapManifest,
  Staircase,
  TilePosition,
} from "../data/schema";
import { TOWN } from "../data/town";
import type { Town } from "../data/townTypes";
import { isTileBlocked } from "./collision";
import { findVenue, venueFor, type OpenVenue } from "./venues";

export type WalkableMap = MapManifest | InteriorMap;

export type PlayerLocation = {
  mapId: string;
  position: TilePosition;
  outside: TilePosition;
  buildingId?: string;
};

export type DirectoryEntry = OpenVenue & {
  anchor: EntityAnchor;
  mapId: string;
  entrance: EntityAnchor | null;
  outside: TilePosition;
  address: string;
};

export type Waypoint = {
  position: TilePosition;
  label: string;
  final: boolean;
};

export const LOCATION_EVENT = "amble:location";
export const DESTINATION_EVENT = "amble:destination";
export const AVATAR_EVENT = "amble:avatar";
export const PANEL_EVENT = "amble:panel";

export const POST_PROMPT_SUFFIX = " · posts";

const BUILDING_NAMES: Record<string, string> = {
  "building-cafe": "Café",
  "building-record-shop": "Record Shop",
  "building-hardware-store": "Hardware Store",
  "building-bakery": "Bakery",
  "building-florist": "Florist",
  "building-tavern": "Tavern",
  "building-diner": "Diner",
  "building-post-office": "Post Office",
  "building-library": "Library",
  "building-community-center": "Community Center",
  "building-antique-shop": "Antique Shop",
  "building-pizza": "Pizzeria",
  "building-barbershop": "Barbershop",
  "park-district": "Park District",
  "train-station": "Train Station",
};

const ROOM_NAMES: Record<string, string> = {
  "library-interior-2f": "Reading room",
  "cafe-interior-2f": "Seating loft",
  "demo-cafe-interior-2f": "Seating loft",
  "community-center-interior-2f": "Gym",
  "pizza-interior-2f": "Party room",
  "tavern-interior-2f": "Private rooms",
  "townhome-2f": "Bedrooms",
  "townhome-3f": "Loft",
  "dungeon-1": "Dungeon B1",
  "dungeon-2": "Dungeon B2",
  "dungeon-3": "Safe room · B3",
};

const ENTITY_NAMES: Record<string, string> = {
  "reader-at-fountain": "reader by the fountain",
  "cafe-barista": "barista",
  "cafe-barista-outside": "barista",
  "cafe-owner": "café owner",
  "sign-community-board": "neighbourhood board",
  "community-bulletin": "community bulletin board",
  "welcome-sign": "welcome sign",
  "sign-park-rules": "park rules",
  "sign-park-district-events": "park events board",
  "shopkeeper-hardware": "hardware shopkeeper",
  "shopkeeper-records": "record shopkeeper",
  "object-bench-north-park": "park bench",
  "object-bench-south-park": "park bench",
  "station-dungeon-hatch": "dungeon hatch",
  "noticeboard": "noticeboard",
  "wanderer": "wanderer",
};

export function sameTile(a: TilePosition, b: TilePosition): boolean {
  return a.tileX === b.tileX && a.tileY === b.tileY;
}

export function tileCenter(map: WalkableMap, position: TilePosition) {
  return {
    x: (position.tileX + 0.5) * map.tileWidth,
    y: (position.tileY + 0.5) * map.tileHeight,
  };
}

export function arrivalFor(town: Town = TOWN): TilePosition {
  const { map, arrival: preferred } = town;

  if (!isTileBlocked(map, preferred.tileX, preferred.tileY)) {
    return { ...preferred };
  }

  for (let tileY = 0; tileY < map.height; tileY += 1) {
    for (let tileX = 0; tileX < map.width; tileX += 1) {
      if (!isTileBlocked(map, tileX, tileY)) return { tileX, tileY };
    }
  }
  throw new Error(`No walkable arrival in ${map.id}`);
}

export function initialLocation(town: Town = TOWN): PlayerLocation {
  const position = arrivalFor(town);
  return { mapId: town.map.id, position, outside: position };
}

export function buildingName(anchor: EntityAnchor): string {
  return BUILDING_NAMES[anchor.id] ??
    (anchor.id.startsWith("mw-s-") ? "Apartments" : "Townhome");
}

function readableId(id: string): string {
  if (id.startsWith("roamer-")) return "passerby";
  if (/^dungeon-\d+-scratch-/.test(id)) return "wall scratching";
  return id
    .replace(/^(sign|object|building)-/, "")
    .replace(/-(1f|2f|3f)-/, "-")
    .replace(/-/g, " ");
}

export function entityName(anchor: EntityAnchor): string {
  if (anchor.type === "building") return buildingName(anchor);
  return ENTITY_NAMES[anchor.id] ?? readableId(anchor.id);
}

export function interactionPrompt(anchor: EntityAnchor): string {
  const venue = venueFor(anchor.id);
  if (venue) {
    if (venue.mode.key === "radio") return `E · Listen to ${venue.mode.name}`;
    return `E · ${venue.venue.action} · ${venue.mode.name}`;
  }

  const name = entityName(anchor);
  if (anchor.interiorMapId) return `E · Enter the ${name.toLowerCase()}`;

  // Only advertise posts for authored post bindings. Other interactions
  // can lead to dialogue, a case, a location or an empty encounter.
  const binding = anchor.contentId ?? anchor.id;
  const hasPosts =
    Object.prototype.hasOwnProperty.call(TOWN.feedSlots, binding) ||
    Object.prototype.hasOwnProperty.call(TOWN.stubPosts, binding);

  const cue = hasPosts ? POST_PROMPT_SUFFIX : "";

  if (anchor.type === "npc") return `E · Talk to the ${name}${cue}`;
  if (anchor.type === "sign" || anchor.id.includes("scratch-")) {
    return `E · Read the ${name}`;
  }
  return `E · Examine the ${name}${cue}`;
}

export function stairPrompt(stair: Staircase): string {
  const label = stair.label ?? "Take the stairs";
  const room = ROOM_NAMES[stair.targetMapId];
  if (room) {
    const destination = room.startsWith("Dungeon")
      ? room
      : `the ${room.toLowerCase()}`;
    return `E · ${label} to ${destination}`;
  }
  return `E · ${label} to the ground floor`;
}

export function streetName(position: TilePosition, town: Town = TOWN): string {
  return town.streetAt(position);
}

/** Breadth-first search over authored staircase links. */
function roomPath(
  town: Town,
  from: string,
  to: string,
): Staircase[] | null {
  const queue: Array<{ id: string; path: Staircase[] }> = [
    { id: from, path: [] },
  ];
  const seen = new Set([from]);

  for (let i = 0; i < queue.length; i += 1) {
    const current = queue[i];
    if (current.id === to) return current.path;
    for (const stair of town.interiors[current.id]?.staircases ?? []) {
      if (seen.has(stair.targetMapId)) continue;
      seen.add(stair.targetMapId);
      queue.push({
        id: stair.targetMapId,
        path: [...current.path, stair],
      });
    }
  }
  return null;
}

export function entranceFor(
  roomId: string,
  town: Town = TOWN,
): EntityAnchor | null {
  return town.map.entities.find((anchor) =>
    anchor.interiorMapId &&
    roomPath(town, anchor.interiorMapId, roomId) !== null,
  ) ?? null;
}

export function floorName(mapId: string): string {
  if (mapId === townMapId()) return "Ground floor";
  if (mapId.startsWith("dungeon-")) return ROOM_NAMES[mapId] ?? "Dungeon";
  const floor = /-(\d+)f$/.exec(mapId)?.[1] ?? "1";
  const room = ROOM_NAMES[mapId];
  return room ? `Floor ${floor} · ${room}` : `Floor ${floor}`;
}

function townMapId(): string {
  return TOWN.map.id;
}

export function locationName(
  location: PlayerLocation,
  town: Town = TOWN,
): string {
  if (location.mapId === town.map.id) {
    return streetName(location.position, town);
  }

  const entrance = town.map.entities.find((a) => a.id === location.buildingId)
    ?? entranceFor(location.mapId, town);
  return `${entrance ? buildingName(entrance) : "Interior"} · ${floorName(location.mapId)}`;
}

export function directoryFor(town: Town = TOWN): DirectoryEntry[] {
  const entries: DirectoryEntry[] = [];

  for (const venue of town.venues) {
    const open = findVenue(town.venues, venue.entityId);
    if (!open) continue;

    const outdoor = town.map.entities.find((a) => a.id === venue.entityId);
    if (outdoor) {
      entries.push({
        ...open,
        anchor: outdoor,
        mapId: town.map.id,
        entrance: null,
        outside: outdoor.position,
        address: streetName(outdoor.position, town),
      });
      continue;
    }

    const room = Object.values(town.interiors).find((map) =>
      map.entities.some((a) => a.id === venue.entityId),
    );
    const anchor = room?.entities.find((a) => a.id === venue.entityId);
    if (!room || !anchor) continue;
    const entrance = entranceFor(room.id, town);
    if (!entrance) continue;

    entries.push({
      ...open,
      anchor,
      mapId: room.id,
      entrance,
      outside: entrance.position,
      address: `${buildingName(entrance)} · ${floorName(room.id)}`,
    });
  }

  return entries.sort((a, b) => a.mode.name.localeCompare(b.mode.name));
}

export const DIRECTORY = directoryFor();

export function nextWaypoint(
  location: PlayerLocation,
  destination: DirectoryEntry,
  town: Town = TOWN,
): Waypoint | null {
  if (location.mapId === destination.mapId) {
    return {
      position: destination.anchor.position,
      label: destination.mode.name,
      final: true,
    };
  }

  if (location.mapId === town.map.id) {
    return destination.entrance
      ? {
          position: destination.entrance.position,
          label: `Enter ${buildingName(destination.entrance)}`,
          final: false,
        }
      : null;
  }

  const direct = roomPath(town, location.mapId, destination.mapId);
  const building = town.map.entities.find((a) => a.id === location.buildingId)
    ?? entranceFor(location.mapId, town);

  const path = direct ?? (
    building?.interiorMapId
      ? roomPath(town, location.mapId, building.interiorMapId)
      : null
  );

  const stair = path?.[0];
  if (stair) {
    return {
      position: { tileX: stair.tileX, tileY: stair.tileY },
      label: stairPrompt(stair).replace(/^E · /, ""),
      final: false,
    };
  }

  const room = town.interiors[location.mapId];
  if (!room) return null;

  return {
    position: room.exitTile,
    label: `Exit to ${streetName(location.outside, town)}`,
    final: false,
  };
}

/** Return the next walkable tile toward a waypoint, including blocked doors. */
export function routeStep(
  map: WalkableMap,
  start: TilePosition,
  goal: TilePosition,
): TilePosition | null {
  const path = routePath(map, start, goal);
  return path ? path[0] ?? goal : null;
}

/** Walkable steps, excluding the origin and any solid destination tile. */
export function routePath(
  map: WalkableMap,
  start: TilePosition,
  goal: TilePosition,
): TilePosition[] | null {
  if (sameTile(start, goal)) return [];

  const index = (p: TilePosition) => p.tileY * map.width + p.tileX;
  const previous = new Int32Array(map.width * map.height).fill(-1);
  const queue = [start];
  const origin = index(start);
  previous[origin] = origin;

  for (let head = 0; head < queue.length; head += 1) {
    const current = queue[head];
    const distance =
      Math.abs(current.tileX - goal.tileX) +
      Math.abs(current.tileY - goal.tileY);

    if (distance === 0 || (distance === 1 &&
      isTileBlocked(map, goal.tileX, goal.tileY))) {
      let cursor = index(current);
      const path: TilePosition[] = [];
      while (cursor !== origin) {
        path.push({
          tileX: cursor % map.width,
          tileY: Math.floor(cursor / map.width),
        });
        cursor = previous[cursor];
      }
      return path.reverse();
    }

    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const next = {
        tileX: current.tileX + dx,
        tileY: current.tileY + dy,
      };
      if (isTileBlocked(map, next.tileX, next.tileY)) continue;
      const key = index(next);
      if (previous[key] !== -1) continue;
      previous[key] = index(current);
      queue.push(next);
    }
  }
  return null;
}
