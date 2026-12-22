/**
 * What a town is: the overworld map, the interiors its buildings open onto,
 * and the canned posts the dialogue frame shows while the stub content client
 * is on (services/content-stub.ts). data/town.ts picks the town the app runs:
 * production's is private; the public build ships a small demo town.
 */
import type { AmblePost, InteriorMap, MapManifest, TilePosition } from "./schema";

export type StubPost = Pick<AmblePost, "author" | "text" | "unix_timestamp">;

/**
 * A place in the town that opens a feed mode (product roadmap Phase 5): the
 * radio in the barbershop opens Radio, the tarot table opens Tarot. The mode
 * is the same one its own tab shows (ui/ModeOverlay.tsx).
 */
export type Venue = {
  /** The anchor the reader walks up to. */
  entityId: string;
  /** The mode's key in src/lib/feedModes.ts. */
  mode: string;
  /** Who or what speaks when the reader walks up, and what they say. */
  speaker: string;
  line: string;
  /** What Enter does there: "Listen", "Read the paper". */
  action: string;
};

/**
 * Detective, played in the town: today's suspects stand in for townsfolk at
 * the witnesses' anchors (the first suspect at the first witness, and so on),
 * and the desk briefs the reader on the case. Null for a town without one.
 */
export type TownDetective = {
  /** The venue anchor whose line carries the case brief. */
  deskId: string;
  witnesses: ReadonlyArray<{ entityId: string; /** "behind the café counter" */ where: string }>;
};

/** An inclusive rectangle of tiles. */
export type TileBounds = { minCol: number; maxCol: number; minRow: number; maxRow: number };

/** Words on the directory's map, placed in tiles and turned by `rotate` degrees. */
export type MapLabel = { x: number; y: number; text: string; rotate?: number };

export type Town = {
  map: MapManifest;
  /** Where a new visitor stands. */
  arrival: TilePosition;
  /** The centre of the town's fountain; null for a town without one. */
  fountain: TilePosition | null;
  mapLabels: ReadonlyArray<MapLabel>;
  /** The street or place an outdoor tile is on: "Main Street". */
  streetAt: (position: TilePosition) => string;
  /** Where park loiterers appear (systems/roamingNpcs.ts); null for no park. */
  parkBounds: TileBounds | null;
  interiors: Readonly<Record<string, InteriorMap>>;
  stubPosts: Readonly<Record<string, ReadonlyArray<StubPost>>>;
  venues: ReadonlyArray<Venue>;
  /** Anchors that show a post from the reader's own feed: anchor id → its place in the feed (0 is the top). */
  feedSlots: Readonly<Record<string, number>>;
  detective: TownDetective | null;
};

/** Interiors keyed by their own id (the `interiorMapId` anchors point at). */
export function interiorsById(maps: ReadonlyArray<InteriorMap>): Readonly<Record<string, InteriorMap>> {
  return Object.fromEntries(maps.map((map) => [map.id, map]));
}
