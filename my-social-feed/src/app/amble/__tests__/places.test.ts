import {
  CAMERA_ZOOM,
  PHASER_HEIGHT_PX,
  PHASER_WIDTH_PX,
  PLACEHOLDER_TILE_SIZE_PX,
} from "../data/constants";
import { TOWN } from "../data/town";
import { isAvatarBoxBlocked, isTileBlocked } from "../systems/collision";
import { findInteractableEntity } from "../systems/interaction";
import {
  DIRECTORY,
  arrivalFor,
  initialLocation,
  interactionPrompt,
  nextWaypoint,
  routeStep,
  stairPrompt,
  tileCenter,
} from "../systems/places";
import { modeByKey } from "../systems/venues";

describe("Amble arrival", () => {
  it("uses an authored, walkable arrival within view of a venue", () => {
    const map = TOWN.map;
    const arrival = arrivalFor();

    expect(arrival).toEqual(TOWN.arrival);

    const spawn = tileCenter(map, arrival);
    expect(isAvatarBoxBlocked(
      map,
      spawn.x,
      spawn.y,
      PLACEHOLDER_TILE_SIZE_PX / 2,
    )).toBe(false);

    const visible = DIRECTORY.filter((entry) => {
      if (entry.mapId !== map.id) return false;
      const point = tileCenter(map, entry.anchor.position);
      return (
        Math.abs(point.x - spawn.x) + map.tileWidth / 2 <
          PHASER_WIDTH_PX / CAMERA_ZOOM / 2 &&
        Math.abs(point.y - spawn.y) + map.tileHeight / 2 <
          PHASER_HEIGHT_PX / CAMERA_ZOOM / 2
      );
    });

    expect(visible.length).toBeGreaterThan(0);
  });

  it("faces a resident with a live content binding at the fountain", () => {
    if (!TOWN.fountain) return;

    const arrival = arrivalFor();
    const resident = findInteractableEntity(
      arrival.tileX,
      arrival.tileY,
      "east",
      TOWN.map.entities,
    );

    expect(resident?.id).toBe("reader-at-fountain");
    expect(resident?.type).toBe("npc");
    expect(TOWN.venues.some((venue) => venue.entityId === resident?.id)).toBe(false);
    expect(TOWN.feedSlots["reader-at-fountain"]).toBeUndefined();
  });
});

describe("Amble places", () => {
  it("resolves every venue to its feed and physical location", () => {
    expect(DIRECTORY).toHaveLength(TOWN.venues.length);

    for (const venue of TOWN.venues) {
      const entry = DIRECTORY.find((item) =>
        item.venue.entityId === venue.entityId,
      );

      expect(entry).toBeDefined();
      expect(entry?.mode).toEqual(modeByKey(venue.mode));
      expect(entry?.anchor.id).toBe(venue.entityId);

      if (entry && entry.mapId !== TOWN.map.id) {
        expect(entry.entrance?.interiorMapId).toBeTruthy();
      }
    }
  });

  it("names people, buildings, signs, feeds and stairs", () => {
    const position = { tileX: 1, tileY: 1 };

    expect(interactionPrompt({
      id: "building-cafe",
      type: "building",
      position,
      interiorMapId: "cafe-interior",
    })).toBe("E · Enter the café");

    expect(interactionPrompt({
      id: "cafe-barista",
      type: "npc",
      position,
    })).toBe("E · Talk to the barista");

    expect(interactionPrompt({
      id: "sign-community-board",
      type: "sign",
      position,
    })).toBe("E · Read the neighbourhood board");

    expect(interactionPrompt({
      id: "town-radio",
      type: "object",
      position,
    })).toBe("E · Listen to Radio");

    expect(stairPrompt({
      ...position,
      label: "Upstairs",
      targetMapId: "library-interior-2f",
      targetTileX: 1,
      targetTileY: 1,
      targetFacing: "south",
    })).toBe("E · Upstairs to the reading room");
  });

  it("guides the player toward a reachable entrance or outdoor venue", () => {
    const location = initialLocation();

    for (const entry of DIRECTORY) {
      const waypoint = nextWaypoint(location, entry);
      expect(waypoint).not.toBeNull();
      if (!waypoint) continue;

      const step = routeStep(TOWN.map, location.position, waypoint.position);
      expect(step).not.toBeNull();
      if (!step) continue;

      expect(isTileBlocked(TOWN.map, step.tileX, step.tileY)).toBe(false);
    }
  });

  it("routes through the station hatch and successive dungeon floors", () => {
    const dungeon = DIRECTORY.find((entry) => entry.mode.key === "dungeon");
    if (!dungeon) return;

    const location = {
      ...initialLocation(),
      buildingId: "train-station",
      mapId: "station-interior",
    };

    expect(nextWaypoint(location, dungeon)?.position).toEqual({
      tileX: 9,
      tileY: 6,
    });

    expect(nextWaypoint({
      ...location,
      mapId: "dungeon-1",
    }, dungeon)?.position).toEqual({
      tileX: 12,
      tileY: 1,
    });

    expect(nextWaypoint({
      ...location,
      mapId: "dungeon-3",
    }, dungeon)?.final).toBe(true);
  });
});
