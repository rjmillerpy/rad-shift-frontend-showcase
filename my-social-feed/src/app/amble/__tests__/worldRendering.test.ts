import { TOWN } from "../data/town";
import type { MapManifest } from "../data/schema";
import { TILE_IDS, TILE_SIZE_PX } from "../data/tileset";
import {
  buildWorldPlan,
  characterDepth,
  DEPTH,
  fitsFootprint,
  footprintCells,
  OBJECTS,
  STATIC_LAYERS,
  supportsLayeredMap,
  TILE_ART,
  type ObjectDefinition,
  type ObjectKind,
  type Placement,
  type WorldMap,
} from "../rendering/worldModel";
import {
  isAvatarBoxBlocked,
  isTileBlocked,
} from "../systems/collision";
import { PLACEHOLDER_TILE_SIZE_PX } from "../data/constants";

const maps: WorldMap[] = [
  TOWN.map,
  ...Object.values(TOWN.interiors),
];

describe("Amble rendering layers", () => {
  it("orders the static passes and reserves a separate character band", () => {
    expect(STATIC_LAYERS).toEqual([
      "ground",
      "detail",
      "objects",
      "canopy",
      "train",
    ]);

    expect(DEPTH.ground).toBeLessThan(DEPTH.detail);
    expect(DEPTH.detail).toBeLessThan(DEPTH.objects);
    expect(DEPTH.objects).toBeLessThan(characterDepth(0, 3200));
    expect(characterDepth(3200, 3200)).toBeLessThan(DEPTH.canopy);
    expect(DEPTH.canopy).toBeLessThan(DEPTH.train);
    expect(DEPTH.train).toBeLessThan(DEPTH.labels);
    expect(DEPTH.labels).toBeLessThan(DEPTH.guidance);
    expect(DEPTH.guidance).toBeLessThan(DEPTH.selection);
    expect(DEPTH.selection).toBeLessThan(DEPTH.arrow);
  });

  it("sorts people by their feet, including fractional positions", () => {
    expect(characterDepth(100, 1000))
      .toBeLessThan(characterDepth(100.25, 1000));

    expect(characterDepth(110, 1000))
      .toBeGreaterThan(characterDepth(109, 1000));

    expect(characterDepth(120, 1000))
      .toBe(characterDepth(120, 1000));
  });

  it("keeps off-map actor depths within the character band", () => {
    expect(characterDepth(-100, 3200))
      .toBeGreaterThan(DEPTH.objects);

    expect(characterDepth(4000, 3200))
      .toBeLessThan(DEPTH.canopy);
  });

  it("splits tree trunks and foreground foliage", () => {
    expect(OBJECTS.tree.layer).toBe("objects");
    expect(OBJECTS.tree.foreground).toBeDefined();
    expect(OBJECTS.flowers.layer).toBe("detail");
    expect(OBJECTS.inlay.layer).toBe("detail");
  });

  it("provides visual data for every existing tile id", () => {
    for (const id of Object.values(TILE_IDS)) {
      expect(TILE_ART[id]).toBeTruthy();
    }
  });
});

describe("Amble renderer selection", () => {
  it("keeps the legacy renderer explicitly selectable", () => {
    for (const map of maps) {
      const plan = buildWorldPlan(map, TOWN, "legacy");

      expect(plan.renderer).toBe("legacy");
      expect(plan.map).toBe(map);
    }
  });

  it("uses layered rendering for the supplied overworld", () => {
    expect(supportsLayeredMap(TOWN.map)).toBe(true);
    expect(buildWorldPlan(TOWN.map, TOWN, "layered").renderer)
      .toBe("layered");
  });

  it("falls back for unsupported decoration, dimensions and tile ids", () => {
    const map = TOWN.map;

    const decorated: MapManifest = {
      ...map,
      layers: {
        ...map.layers,
        decoration: map.layers.ground.map((row) => row.map(() => 0)),
      },
    };

    const unknown: MapManifest = {
      ...map,
      layers: {
        ...map.layers,
        ground: map.layers.ground.map((row) => row.slice()),
      },
    };

    unknown.layers.ground[0][0] = 999999;

    for (const candidate of [
      decorated,
      unknown,
      { ...map, tileWidth: 48 },
      { ...map, tileHeight: 16 },
      { ...map, tilesetRefs: ["external-atlas"] },
    ]) {
      expect(buildWorldPlan(candidate, TOWN, "layered").renderer)
        .toBe("legacy");
    }
  });

  it("retains every original interaction anchor", () => {
    for (const map of maps) {
      const plan = buildWorldPlan(map, TOWN, "layered");

      expect(plan.map.entities).toBe(map.entities);

      if (plan.renderer === "legacy") continue;

      const represented = [
        ...plan.residents.map((entity) => entity.id),
        ...plan.objects
          .map((object) => object.entityId)
          .filter((id): id is string => id !== undefined),
      ].sort();

      expect(represented).toEqual(
        map.entities.map((entity) => entity.id).sort(),
      );
    }
  });
});

describe("Amble collision parity", () => {
  for (const map of maps) {
    it(`preserves every collision cell and avatar boundary in ${map.id}`, () => {
      const original = map.layers.collision.map((row) => row.slice());
      const ground = map.layers.ground.map((row) => row.slice());
      const entities = JSON.stringify(map.entities);

      const legacy = buildWorldPlan(map, TOWN, "legacy");
      const layered = buildWorldPlan(map, TOWN, "layered");

      expect(legacy.map.layers.collision).toBe(map.layers.collision);
      expect(layered.map.layers.collision).toBe(map.layers.collision);
      expect(map.layers.collision).toEqual(original);
      expect(map.layers.ground).toEqual(ground);
      expect(JSON.stringify(map.entities)).toBe(entities);

      const baseline: WorldMap = {
        ...map,
        layers: {
          ...map.layers,
          collision: original,
        },
      };

      const mismatches: string[] = [];
      const half = PLACEHOLDER_TILE_SIZE_PX / 2;

      for (let y = -1; y <= map.height; y += 1) {
        for (let x = -1; x <= map.width; x += 1) {
          const before = isTileBlocked(baseline, x, y);

          if (
            isTileBlocked(legacy.map, x, y) !== before ||
            isTileBlocked(layered.map, x, y) !== before
          ) {
            mismatches.push(`tile ${x},${y}`);
          }

          for (const [dx, dy] of [
            [0, 0],
            [map.tileWidth / 2, map.tileHeight / 2],
            [map.tileWidth - 1, map.tileHeight - 1],
            [half, half],
          ]) {
            const px = x * map.tileWidth + dx;
            const py = y * map.tileHeight + dy;

            const expected = isAvatarBoxBlocked(baseline, px, py, half);

            if (
              isAvatarBoxBlocked(legacy.map, px, py, half) !== expected ||
              isAvatarBoxBlocked(layered.map, px, py, half) !== expected
            ) {
              mismatches.push(`avatar ${px},${py}`);
            }
          }
        }
      }

      expect(mismatches).toEqual([]);
    });
  }

  it("preserves overrides that disagree with the tile artwork", () => {
    const map: MapManifest = {
      ...TOWN.map,
      layers: {
        ground: TOWN.map.layers.ground.map((row) => row.slice()),
        collision: TOWN.map.layers.collision.map((row) => row.slice()),
      },
    };

    map.layers.ground[1][1] = TILE_IDS.WATER;
    map.layers.collision[1][1] = 0;

    map.layers.ground[1][2] = TILE_IDS.GRASS;
    map.layers.collision[1][2] = 1;

    const plan = buildWorldPlan(map, TOWN, "layered");

    expect(plan.renderer).toBe("layered");
    expect(isTileBlocked(plan.map, 1, 1)).toBe(false);
    expect(isTileBlocked(plan.map, 2, 1)).toBe(true);
  });
});

describe("Amble object footprints", () => {
  it("defines positive, integral footprints and valid artwork anchors", () => {
    for (const [kind, spec] of Object.entries(OBJECTS)) {
      expect(Number.isInteger(spec.footprint.width)).toBe(true);
      expect(Number.isInteger(spec.footprint.height)).toBe(true);
      expect(Number.isInteger(spec.footprint.left)).toBe(true);
      expect(Number.isInteger(spec.footprint.top)).toBe(true);

      expect(spec.footprint.width).toBeGreaterThan(0);
      expect(spec.footprint.height).toBeGreaterThan(0);

      expect(spec.anchor.x).toBeGreaterThanOrEqual(0);
      expect(spec.anchor.y).toBeGreaterThanOrEqual(0);
      expect(spec.anchor.x).toBeLessThanOrEqual(spec.size.width);
      expect(spec.anchor.y).toBeLessThanOrEqual(spec.size.height);

      const placement: Placement = {
        kind: kind as ObjectKind,
        position: { tileX: 10, tileY: 10 },
      };

      const cells = footprintCells(placement);

      expect(cells).toHaveLength(
        spec.footprint.width * spec.footprint.height,
      );

      expect(new Set(
        cells.map(({ tileX, tileY }) => `${tileX},${tileY}`),
      ).size).toBe(cells.length);
    }
  });

  it("keeps tree artwork larger than its single-cell footprint", () => {
    const tree: Placement = {
      kind: "tree",
      position: { tileX: 4, tileY: 5 },
    };

    expect(footprintCells(tree)).toEqual([
      { tileX: 4, tileY: 5 },
    ]);

    expect(OBJECTS.tree.size.width).toBeGreaterThan(TILE_SIZE_PX);
    expect(OBJECTS.tree.size.height).toBeGreaterThan(TILE_SIZE_PX);
  });

  it("centres the fountain over exactly nine cells", () => {
    const fountain: Placement = {
      kind: "fountain",
      position: { tileX: 10, tileY: 10 },
    };

    expect(footprintCells(fountain)).toEqual([
      { tileX: 9, tileY: 9 },
      { tileX: 10, tileY: 9 },
      { tileX: 11, tileY: 9 },
      { tileX: 9, tileY: 10 },
      { tileX: 10, tileY: 10 },
      { tileX: 11, tileY: 10 },
      { tileX: 9, tileY: 11 },
      { tileX: 10, tileY: 11 },
      { tileX: 11, tileY: 11 },
    ]);
  });

  it("rejects a footprint that extends beyond a map", () => {
    expect(fitsFootprint(TOWN.map, {
      kind: "fountain",
      position: { tileX: 0, tileY: 0 },
    })).toBe(false);
  });

  it("keeps the footprint unchanged when artwork becomes a sprite", () => {
    const placement: Placement = {
      kind: "bench",
      position: { tileX: 8, tileY: 9 },
    };

    const sprite: ObjectDefinition = {
      ...OBJECTS.bench,
      visual: {
        kind: "sprite",
        atlas: "amble-world-v1",
        frame: "object/bench/base/00",
      },
    };

    expect(footprintCells(placement, sprite))
      .toEqual(footprintCells(placement));
  });

  it("validates every planned object against the authored grid", () => {
    for (const map of maps) {
      const plan = buildWorldPlan(map, TOWN, "layered");

      for (const placement of plan.objects) {
        expect(fitsFootprint(map, placement)).toBe(true);
      }
    }
  });

  it("uses the town-provided fountain only when one exists", () => {
    const plan = buildWorldPlan(TOWN.map, TOWN, "layered");

    const fountains = plan.objects.filter(
      (placement) => placement.kind === "fountain",
    );

    if (TOWN.fountain) {
      expect(fountains).toHaveLength(1);
      expect(fountains[0].position).toEqual(TOWN.fountain);

      for (const cell of footprintCells(fountains[0])) {
        expect(isTileBlocked(
          TOWN.map,
          cell.tileX,
          cell.tileY,
        )).toBe(true);
      }
    } else {
      expect(fountains).toEqual([]);
    }
  });

  it("keeps decorative placements away from the arrival tile", () => {
    const plan = buildWorldPlan(TOWN.map, TOWN, "layered");

    for (const placement of plan.objects) {
      if (placement.entityId) continue;

      const overlaps = footprintCells(placement).some((position) =>
        position.tileX === TOWN.arrival.tileX &&
        position.tileY === TOWN.arrival.tileY,
      );

      expect(overlaps).toBe(false);
    }
  });
});
