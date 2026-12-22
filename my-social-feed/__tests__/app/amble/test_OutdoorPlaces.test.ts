jest.mock("@/app/amble/data/town", () =>
  jest.requireActual("@/app/amble/data/town"),
);

import type {
  EntityAnchor,
  Staircase,
} from "@/app/amble/data/schema";
import { TOWN } from "@/app/amble/data/town";
import type { Town } from "@/app/amble/data/townTypes";
import {
  arrivalFor,
  buildingName,
  directoryFor,
  entranceFor,
  entityName,
  floorName,
  initialLocation,
  interactionPrompt,
  locationName,
  nextWaypoint,
  routeStep,
  stairPrompt,
  streetName,
  type DirectoryEntry,
  type PlayerLocation,
} from "@/app/amble/systems/places";
import {
  fixture,
  tile,
} from "../../../test-utils/ambleOutdoorScene";

const mainId = "demo-cafe-interior";
const loftId = "demo-cafe-interior-2f";
const main = TOWN.interiors[mainId];
const loft = TOWN.interiors[loftId];

function destination(entityId: string): DirectoryEntry {
  const entry = directoryFor(TOWN).find((item) =>
    item.venue.entityId === entityId,
  );
  if (!entry) throw new Error(`Missing public destination ${entityId}`);
  return entry;
}

function location(mapId: string, buildingId?: string): PlayerLocation {
  const base = {
    mapId,
    position: tile(4, 3),
    outside: tile(27, 12),
  };
  return buildingId ? { ...base, buildingId } : base;
}

function anchor(
  id: string,
  type: EntityAnchor["type"] = "object",
): EntityAnchor {
  return { id, type, position: tile(1, 1) };
}

describe("Arrival and outdoor addresses", () => {
  it("uses the preferred walkable arrival without exposing mutable town data", () => {
    const arrival = arrivalFor(TOWN);

    expect(arrival).toEqual(tile(26, 13));
    expect(arrival).not.toBe(TOWN.arrival);

    arrival.tileX = 0;
    expect(initialLocation(TOWN)).toEqual({
      mapId: "demo-town",
      position: tile(26, 13),
      outside: tile(26, 13),
    });
  });

  it("finds the first usable square when a preferred arrival is obstructed", () => {
    const map = fixture(4, 3);

    map.layers.collision = [
      [1, 1, 1, 1],
      [1, 1, 0, 0],
      [0, 0, 0, 0],
    ];

    const town: Town = { ...TOWN, map, arrival: tile(0, 0) };
    expect(arrivalFor(town)).toEqual(tile(2, 1));
    expect(initialLocation(town).outside).toEqual(tile(2, 1));

    for (const row of map.layers.collision) row.fill(1);

    expect(() => initialLocation(town))
      .toThrow("No walkable arrival in fixture-outdoors");
  });

  it("names outdoor locations using the current tile and indoor locations using the entrance", () => {
    expect(streetName(tile(9, 23), TOWN)).toBe("Pond Walk");
    expect(streetName(tile(19, 3), TOWN)).toBe("Cross Street");
    expect(locationName(initialLocation(TOWN), TOWN)).toBe("Main Street");

    expect(locationName(location(mainId, "building-cafe"), TOWN))
      .toBe("Café · Floor 1");
    expect(locationName(location(loftId), TOWN))
      .toBe("Café · Floor 2 · Seating loft");
    expect(locationName(location("fixture-room-4f"), TOWN))
      .toBe("Interior · Floor 4");
  });
});

describe("Public directory and entering or leaving places", () => {
  it("lists all six public venues in name order with accurate entrance addresses", () => {
    const entries = directoryFor(TOWN);
    expect(entries).toHaveLength(6);

    expect(entries.map((entry) => entry.venue.entityId).sort()).toEqual([
      "cafe-loft-bookshelf",
      "garden-bed",
      "newsstand",
      "pond-bubbles",
      "shop-windows",
      "town-radio",
    ]);

    const names = entries.map((entry) => entry.mode.name);
    expect(names).toEqual([...names].sort((a, b) => a.localeCompare(b)));

    expect(destination("newsstand")).toMatchObject({
      mapId: "demo-town",
      entrance: null,
      outside: tile(14, 12),
      address: "Main Street",
    });

    expect(destination("pond-bubbles")).toMatchObject({
      outside: tile(12, 23),
      address: "Pond Walk",
    });

    expect(destination("town-radio")).toMatchObject({
      mapId: mainId,
      outside: tile(27, 11),
      entrance: { id: "building-cafe" },
      address: "Café · Floor 1",
    });

    expect(destination("cafe-loft-bookshelf")).toMatchObject({
      mapId: loftId,
      outside: tile(27, 11),
      entrance: { id: "building-cafe" },
      address: "Café · Floor 2 · Seating loft",
    });
  });

  it("omits unsupported modes, missing anchors and inaccessible interiors", () => {
    const paper = TOWN.venues.find((venue) => venue.entityId === "newsstand")!;
    const radio = TOWN.venues.find((venue) => venue.entityId === "town-radio")!;

    const town: Town = {
      ...TOWN,
      map: {
        ...TOWN.map,
        entities: TOWN.map.entities.filter((entity) => !entity.interiorMapId),
      },
      venues: [
        paper,
        radio,
        { ...paper, entityId: "fixture-missing" },
        { ...paper, entityId: "garden-bed", mode: "fixture-invalid-mode" },
      ],
    };

    expect(directoryFor(town).map((item) => item.venue.entityId))
      .toEqual(["newsstand"]);
    expect(entranceFor(mainId, town)).toBeNull();
  });

  it("follows the public entrance, staircase and final destination in order", () => {
    const bookshelf = destination("cafe-loft-bookshelf");

    expect(entranceFor(loftId, TOWN)?.id).toBe("building-cafe");

    expect(nextWaypoint(initialLocation(TOWN), bookshelf, TOWN)).toEqual({
      position: tile(27, 11),
      label: "Enter Café",
      final: false,
    });

    expect(nextWaypoint(location(mainId), bookshelf, TOWN)).toEqual({
      position: tile(8, 4),
      label: "Upstairs to the seating loft",
      final: false,
    });

    expect(nextWaypoint(location(loftId), bookshelf, TOWN)).toEqual({
      position: tile(6, 1),
      label: bookshelf.mode.name,
      final: true,
    });
  });

  it("routes an upstairs visitor downstairs before directing them out to the street", () => {
    const paper = destination("newsstand");

    expect(nextWaypoint(location(loftId), paper, TOWN)).toEqual({
      position: tile(8, 4),
      label: "Downstairs to the ground floor",
      final: false,
    });

    expect(nextWaypoint(location(mainId, "building-cafe"), paper, TOWN))
      .toEqual({
        position: main.exitTile,
        label: "Exit to Main Street",
        final: false,
      });

    const outside = {
      ...initialLocation(TOWN),
      position: tile(27, 12),
    };

    expect(nextWaypoint(outside, paper, TOWN)).toEqual({
      position: tile(14, 12),
      label: paper.mode.name,
      final: true,
    });

    expect(nextWaypoint(location(loftId), destination("town-radio"), TOWN))
      .toEqual({
        position: loft.exitTile,
        label: "Downstairs to the ground floor",
        final: false,
      });
  });

  it("does not invent an entrance or a route from a missing map", () => {
    const paper = destination("newsstand");

    expect(nextWaypoint(location("fixture-lost"), paper, TOWN)).toBeNull();

    const missingDoor = {
      ...destination("town-radio"),
      entrance: null,
    };

    expect(nextWaypoint(initialLocation(TOWN), missingDoor, TOWN)).toBeNull();
    expect(entranceFor("fixture-unreachable", TOWN)).toBeNull();
  });

  it("handles staircase cycles and chooses the shortest authored route", () => {
    const stair = (
      x: number,
      targetMapId: string,
      label: string,
    ): Staircase => ({
      tileX: x,
      tileY: 3,
      targetMapId,
      targetTileX: 2,
      targetTileY: 3,
      targetFacing: "south",
      label,
    });

    const first = {
      ...main,
      id: "fixture-first",
      staircases: [
        stair(1, "fixture-detour", "Long route"),
        stair(2, "fixture-top", "Direct"),
      ],
    };

    const detour = {
      ...loft,
      id: "fixture-detour",
      staircases: [
        stair(3, first.id, "Back"),
        stair(4, "fixture-top", "Continue"),
      ],
    };

    const top = {
      ...loft,
      id: "fixture-top",
      staircases: [stair(5, first.id, "Return")],
    };

    const door: EntityAnchor = {
      id: "building-fixture",
      type: "building",
      position: tile(2, 2),
      interiorMapId: first.id,
    };

    const town: Town = {
      ...TOWN,
      map: fixture(6, 6, [door]),
      interiors: {
        [first.id]: first,
        [detour.id]: detour,
        [top.id]: top,
      },
    };

    expect(entranceFor(top.id, town)).toEqual(door);
    expect(entranceFor("fixture-absent", town)).toBeNull();

    const goal = {
      ...destination("cafe-loft-bookshelf"),
      entrance: door,
      mapId: top.id,
    };

    expect(nextWaypoint(location(first.id), goal, town)).toEqual({
      position: tile(2, 3),
      label: "Direct to the ground floor",
      final: false,
    });
  });
});

describe("Outdoor walking directions", () => {
  it("finds a detour through a gap instead of sending the player into a wall", () => {
    const map = fixture(5, 5);
    for (let y = 1; y < 5; y += 1) {
      map.layers.collision[y][2] = 1;
    }

    expect(routeStep(map, tile(1, 2), tile(3, 2))).toEqual(tile(1, 1));
    expect(routeStep(map, tile(1, 0), tile(3, 2))).toEqual(tile(2, 0));
    expect(routeStep(map, tile(3, 0), tile(3, 2))).toEqual(tile(3, 1));

    map.layers.collision[0][2] = 1;
    expect(routeStep(map, tile(1, 2), tile(3, 2))).toBeNull();
  });

  it("points directly into an adjacent blocked door but never walks through it", () => {
    const map = fixture(5, 5);
    map.layers.collision[2][3] = 1;
    const door = tile(3, 2);

    expect(routeStep(map, tile(1, 2), door)).toEqual(tile(2, 2));
    expect(routeStep(map, tile(2, 2), door)).toEqual(door);
    expect(routeStep(map, door, door)).toEqual(door);

    expect(routeStep(TOWN.map, tile(27, 12), tile(27, 11)))
      .toEqual(tile(27, 11));
  });

  it("uses a stable first step when two shortest routes are available", () => {
    const map = fixture(5, 5);

    expect(routeStep(map, tile(2, 2), tile(3, 1))).toEqual(tile(2, 1));
    expect(routeStep(map, tile(2, 2), tile(3, 3))).toEqual(tile(3, 2));
    expect(routeStep(map, tile(2, 2), tile(1, 3))).toEqual(tile(2, 3));
  });
});

describe("Outdoor interaction copy", () => {
  it("distinguishes public venues, people, signs and examinable objects", () => {
    const radio = destination("town-radio");
    const paper = destination("newsstand");

    expect(interactionPrompt(radio.anchor))
      .toBe(`E · Listen to ${radio.mode.name}`);
    expect(interactionPrompt(paper.anchor))
      .toBe(`E · Read the paper · ${paper.mode.name}`);

    expect(interactionPrompt(anchor("roamer-17", "npc")))
      .toBe("E · Talk to the passerby");
    expect(interactionPrompt(anchor("welcome-sign", "sign")))
      .toBe("E · Read the welcome sign");
    expect(interactionPrompt(anchor("sign-fixture-notice", "sign")))
      .toBe("E · Read the fixture notice");
    expect(interactionPrompt(anchor("object-2f-blue-box")))
      .toBe("E · Examine the 2f blue box");
    expect(interactionPrompt(anchor("object-blue-2f-box")))
      .toBe("E · Examine the blue box");
    expect(interactionPrompt(anchor("dungeon-7-scratch-note")))
      .toBe("E · Read the wall scratching");
  });

  it("uses meaningful entrance names even for unnamed fixture buildings", () => {
    expect(buildingName(anchor("building-cafe", "building"))).toBe("Café");
    expect(buildingName(anchor("mw-s-fixture", "building"))).toBe("Apartments");
    expect(entityName(anchor("building-fixture", "building"))).toBe("Townhome");

    expect(interactionPrompt({
      ...anchor("building-fixture", "building"),
      interiorMapId: "fixture-room",
    })).toBe("E · Enter the townhome");
  });

  it("distinguishes a named loft, ordinary floor and unnamed staircase", () => {
    expect(floorName(loftId)).toBe("Floor 2 · Seating loft");
    expect(floorName("fixture-5f")).toBe("Floor 5");
    expect(floorName("fixture-room")).toBe("Floor 1");
    expect(floorName("dungeon-8")).toBe("Dungeon");

    const stair: Staircase = {
      tileX: 1,
      tileY: 1,
      targetMapId: "fixture-room",
      targetTileX: 2,
      targetTileY: 2,
      targetFacing: "north",
    };

    expect(stairPrompt(stair)).toBe("E · Take the stairs to the ground floor");
    expect(stairPrompt({ ...stair, targetMapId: loftId, label: "Upstairs" }))
      .toBe("E · Upstairs to the seating loft");
    expect(stairPrompt({ ...stair, targetMapId: "dungeon-1", label: "Descend" }))
      .toBe("E · Descend to Dungeon B1");
  });
});
