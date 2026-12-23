import { localDay } from "@/components/feedMode/seeded";
import type { EntityAnchor, InteriorMap, TilePosition } from "../data/schema";
import { TOWN } from "../data/town";
import { isTileBlocked } from "./collision";
import { readerAccount } from "./feedSlots";
import { entityName, routePath, sameTile } from "./places";

export const ROOM_EVENT = "amble:favour-room";
export const WAIT_EVENT = "amble:favour-wait";

type Place = { name: string; position: TilePosition };
export type Walk = {
  day: string;
  goal: Place;
  via?: Place;
  passed: boolean;
  color: number;
};
export type Waiting = { walk: Walk; replace?: string } | null;

export const props = ["plant", "lamp", "books"] as const;
export type Prop = typeof props[number];
export type Layout = Record<Prop, TilePosition>;
export type Visit = {
  day: string;
  room: InteriorMap;
  before: Layout;
  now: Layout;
  moved: Prop;
};

type Progress = { day: string; state: "closed" } |
  { day: string; state: "walking"; walk: Walk };

function hasVenue(room: InteriorMap | null | undefined): room is InteriorMap {
  return Boolean(room?.entities?.some(e =>
    TOWN.venues?.some(v => v.entityId === e.id),
  ));
}

export function daily(date = new Date()) {
  const day = localDay(date);
  const seed = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;
  const kind = seed % 2
    ? "walk"
    : Object.values(TOWN.interiors ?? {}).some(hasVenue) ? "room" : null;
  return { day, seed, kind } as const;
}

const memory = new Map<string, string>();

function key(id: string) {
  return "amble:favours:" + JSON.stringify([readerAccount(), TOWN.map.id, id]);
}

function read<T>(id: string): T | null {
  const name = key(id);
  try {
    const raw = memory.get(name) ?? window.localStorage.getItem(name);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function write(id: string, value: unknown) {
  const name = key(id);
  const raw = JSON.stringify(value);
  try {
    window.localStorage.setItem(name, raw);
    memory.delete(name);
  } catch {
    memory.set(name, raw);
  }
}

function progress(day: string) {
  const saved = read<Progress>("today");
  return saved?.day === day ? saved : null;
}

export function finish(day: string) {
  write("today", { day, state: "closed" });
}

export function saveWalk(walk: Walk) {
  write("today", { day: walk.day, state: "walking", walk });
}

export function activeWalk(date = new Date()): Walk | null {
  const saved = progress(daily(date).day);
  if (saved?.state !== "walking") return null;
  const walk = saved.walk;
  const p = walk?.goal?.position;
  return p && Number.isInteger(p.tileX) && Number.isInteger(p.tileY) &&
    !isTileBlocked(TOWN.map, p.tileX, p.tileY) ? walk : null;
}

function distance(a: TilePosition, b: TilePosition) {
  return Math.abs(a.tileX - b.tileX) + Math.abs(a.tileY - b.tileY);
}

// Pick a reachable edge for solid landmarks such as the fountain.
function approach(start: TilePosition, place: Place): Place | undefined {
  const { tileX, tileY } = place.position;
  for (let radius = 0; radius <= 3; radius++) {
    for (let y = tileY - radius; y <= tileY + radius; y++) {
      for (let x = tileX - radius; x <= tileX + radius; x++) {
        const position = { tileX: x, tileY: y };
        if (distance(position, place.position) !== radius ||
            isTileBlocked(TOWN.map, x, y)) continue;
        if (routePath(TOWN.map, start, position)) return { ...place, position };
      }
    }
  }
}

export function offerWalk(
  resident: EntityAnchor,
  start: TilePosition,
  date = new Date(),
): Walk | null {
  const { day, kind, seed } = daily(date);
  if (kind !== "walk" || progress(day) || resident.type !== "npc" ||
      resident.contentId !== "wanderer" || !resident.id.startsWith("roamer-")) return null;

  const places: Place[] = [];
  if (TOWN.fountain) places.push({ name: "fountain", position: TOWN.fountain });
  for (const anchor of TOWN.map.entities) {
    if (anchor.type === "npc") continue;
    const name = entityName(anchor).toLowerCase();
    if (name === "apartments" || name === "townhome") continue;
    places.push({ name, position: anchor.position });
  }

  const options = places.filter(p => distance(start, p.position) > 4);
  for (let i = 0; i < options.length; i++) {
    const goal = approach(start, options[(Math.abs(seed) + i) % options.length]);
    if (!goal || distance(start, goal.position) < 3) continue;
    const landmark = options.find(p => p.name !== goal.name &&
      distance(p.position, goal.position) > 5);
    const via = landmark && Math.abs(seed) % 4 === 1
      ? approach(start, landmark) : undefined;
    return {
      day, goal, via, passed: false,
      color: (resident as EntityAnchor & { color?: number }).color ?? 0xffd166,
    };
  }
  return null;
}

export function advanceWalk(walk: Walk, position: TilePosition) {
  const passed = walk.passed || Boolean(walk.via && distance(position, walk.via.position) <= 2);
  return {
    walk: passed === walk.passed ? walk : { ...walk, passed },
    reply: distance(position, walk.goal.position) <= 1
      ? passed ? "that detour was cute. ty" : "hey, you made it. ty"
      : null,
  };
}

export function directions(walk: Walk, start: TilePosition, hint: boolean) {
  const stops = walk.via && !walk.passed ? [walk.via, walk.goal] : [walk.goal];
  const lines: string[] = [];
  let from = start;
  for (const stop of stops) {
    const path = routePath(TOWN.map, from, stop.position);
    if (!path) return "meet me by the " + walk.goal.name;
    const runs: { dir: string; count: number }[] = [];
    for (const tile of path) {
      const dir = tile.tileX > from.tileX ? "east" : tile.tileX < from.tileX
        ? "west" : tile.tileY > from.tileY ? "south" : "north";
      const last = runs[runs.length - 1];
      if (last?.dir === dir) last.count++;
      else runs.push({ dir, count: 1 });
      from = tile;
    }
    if (!runs.length) continue;
    if (hint) return "head " + runs[0].dir + " toward the " + stop.name;
    lines.push(runs.map(r => r.count + " " + r.dir).join(", then ") + " to the " + stop.name);
  }
  return lines.join(". then ") || "i’m right here";
}

function spots(room: InteriorMap) {
  const free: TilePosition[] = [];
  for (let y = 1; y < room.height - 1; y++) {
    for (let x = 1; x < room.width - 1; x++) {
      const p = { tileX: x, tileY: y };
      if (isTileBlocked(room, x, y) || sameTile(p, room.exitTile) ||
          room.entities.some(e => sameTile(p, e.position)) ||
          room.staircases?.some(s => sameTile(p, s))) continue;
      free.push(p);
    }
  }
  return free;
}

export function visitRoom(room: InteriorMap | null | undefined, date = new Date()) {
  if (!hasVenue(room)) return null;
  const free = spots(room);
  if (free.length < 4) return null;
  const id = "room:" + room.id;
  const saved = read<Layout>(id);
  const valid = saved && props.every((p, i) => saved[p] &&
    free.some(t => sameTile(t, saved[p])) &&
    props.slice(0, i).every(q => !sameTile(saved[p], saved[q])));
  const before = valid && saved ? saved : {
    plant: free[0], lamp: free[free.length - 1], books: free[Math.floor(free.length / 2)],
  };
  const { day, seed, kind } = daily(date);
  if (!valid || kind !== "room" || progress(day)) {
    if (!valid) write(id, before);
    return { layout: before, visit: null };
  }

  const moved = props[Math.abs(seed) % props.length];
  const empty = free.filter(t => props.every(p => !sameTile(t, before[p])));
  const far = empty.sort((a, b) => distance(b, before[moved]) - distance(a, before[moved]));
  const now = { ...before, [moved]: far[Math.abs(seed) % Math.min(3, far.length)] };
  const visit: Visit = { day, room, before, now, moved };
  write(id, now);
  finish(day);
  return { layout: now, visit };
}

export function answer(visit: Visit, choice: Prop | "hint" | "tell me") {
  const p = visit.now[visit.moved];
  const area = (p.tileY < visit.room.height / 2 ? "top" : "bottom") +
    (p.tileX < visit.room.width / 2 ? " left" : " right");
  if (choice === "hint") return { text: "peek at the " + area, done: false };
  if (choice === "tell me") return { text: "the " + visit.moved + ". " + area + " now", done: true };
  return choice === visit.moved
    ? { text: "yeah, kinda like it there", done: true }
    : { text: "nah, not that one", done: false };
}
