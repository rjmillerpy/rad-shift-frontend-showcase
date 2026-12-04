/**
 * The contract every town (data/townTypes.ts) meets, whichever one a build
 * ships. Not a test of one source file: test_town.test.ts runs it on the
 * build's town, and the private repo also runs it on the public demo town.
 */
import { MapManifestSchema, type EntityAnchor, type MapLayers } from "@/app/amble/data/schema";
import { FEED_MODE_LIST } from "@/lib/feedModes";
import { SUSPECT_COUNT } from "@/app/detective/caseFile";
import type { Town } from "@/app/amble/data/townTypes";
import { inBounds, isWalkable } from "./maps/interiors/_mapAssertions";

type Floor = { width: number; height: number; layers: MapLayers; entities: readonly EntityAnchor[] };

function walkable(floor: Floor, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < floor.width && y < floor.height && floor.layers.collision[y]?.[x] === 0;
}

export function describeTown(name: string, town: Town): void {
  const { map, interiors, stubPosts, venues, feedSlots, detective } = town;
  const floors: Floor[] = [map, ...Object.values(interiors)];
  const anchorIds = [
    ...map.entities.map((e) => e.id),
    ...Object.values(interiors).flatMap((interior) => interior.entities.map((e) => e.id)),
  ];

  describe(`town ${name}`, () => {
    it("has a map that parses with MapManifestSchema", () => {
      expect(MapManifestSchema.parse(map).id).toBe(map.id);
    });

    it("keeps every anchor in bounds with a unique id", () => {
      const ids = map.entities.map((e) => e.id);
      expect(new Set(ids).size).toBe(ids.length);
      const outside = map.entities.filter(
        (e) => e.position.tileX < 0 || e.position.tileY < 0 || e.position.tileX >= map.width || e.position.tileY >= map.height,
      );
      expect(outside.map((e) => e.id)).toEqual([]);
    });

    it("resolves every interiorMapId and staircase target", () => {
      const missing = [
        ...map.entities.flatMap((e) => (e.interiorMapId && !interiors[e.interiorMapId] ? [e.interiorMapId] : [])),
        ...Object.values(interiors).flatMap((i) => i.staircases.flatMap((s) => (interiors[s.targetMapId] ? [] : [s.targetMapId]))),
      ];
      expect(missing).toEqual([]);
    });

    it("keys every interior by its own id, with a walkable exit", () => {
      for (const [id, interior] of Object.entries(interiors)) {
        expect(interior.id).toBe(id);
        expect(inBounds(interior, interior.exitTile)).toBe(true);
        expect(isWalkable(interior, interior.exitTile)).toBe(true);
      }
    });

    it("puts every venue on a walkable anchor of its own, clear of other anchors, opening a mode that exists", () => {
      const keys = FEED_MODE_LIST.map((m) => m.key);
      const problems = venues.flatMap((v) => {
        const floor = floors.find((f) => f.entities.some((e) => e.id === v.entityId));
        const anchor = floor?.entities.find((e) => e.id === v.entityId);
        if (!floor || !anchor) return [`${v.entityId}: no anchor`];
        const { tileX: x, tileY: y } = anchor.position;
        const crowded = floor.entities.filter((e) => e !== anchor && Math.abs(e.position.tileX - x) + Math.abs(e.position.tileY - y) <= 1);
        const reachable = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => walkable(floor, x + dx, y + dy));
        return [
          ...(keys.includes(v.mode) && v.mode !== "amble" ? [] : [`${v.entityId}: mode ${v.mode}`]),
          ...(walkable(floor, x, y) && reachable ? [] : [`${v.entityId}: not reachable`]),
          ...crowded.map((e) => `${v.entityId}: next to ${e.id}`),
          ...(v.entityId in stubPosts ? [`${v.entityId}: also has stub posts`] : []),
        ];
      });
      expect(problems).toEqual([]);
      expect(new Set(venues.map((v) => v.entityId)).size).toBe(venues.length);
    });

    it("only gives feed slots to anchors that exist, each a different place in the feed", () => {
      expect(Object.keys(feedSlots).filter((id) => !anchorIds.includes(id))).toEqual([]);
      const places = Object.values(feedSlots);
      expect(new Set(places).size).toBe(places.length);
      expect(places.every((n) => Number.isInteger(n) && n >= 0)).toBe(true);
    });

    it("gives Detective a desk that opens it and enough townsfolk to hold every suspect", () => {
      if (!detective) return;
      expect(venues.find((v) => v.entityId === detective.deskId)?.mode).toBe("detective");
      expect(detective.witnesses.length).toBeGreaterThanOrEqual(SUSPECT_COUNT);
      const ids = detective.witnesses.map((w) => w.entityId);
      expect(ids.filter((id) => !anchorIds.includes(id))).toEqual([]);
      expect(new Set(ids).size).toBe(ids.length);
    });

    it("only has stub posts for anchors that exist", () => {
      expect(Object.keys(stubPosts).filter((id) => !anchorIds.includes(id))).toEqual([]);
    });
  });
}
