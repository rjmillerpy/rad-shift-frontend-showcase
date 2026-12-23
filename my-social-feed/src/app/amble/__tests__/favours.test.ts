/** @jest-environment jsdom */
import { TOWN, room } from "../test-utils/favourTown";
import {
  activeWalk, advanceWalk, answer, daily, finish, offerWalk, props,
  saveWalk, visitRoom,
} from "../systems/favours";

jest.mock("../data/town", () => jest.requireActual("../test-utils/favourTown"));
jest.mock("../systems/feedSlots", () => ({ readerAccount: () => "sam" }));
jest.mock("../systems/places", () => ({
  ...jest.requireActual("../systems/places"),
  entityName: () => "Shop",
}));

const dates = Array.from({ length: 8 }, (_, i) => new Date(2026, 5, i + 1));
const roomDay = dates.find(d => daily(d).kind === "room")!;
const resident = {
  type: "npc", id: "roamer-2", contentId: "wanderer", position: TOWN.arrival,
} as const;

beforeEach(() => localStorage.clear());

test("a local day has a stable offer and only one kind", () => {
  const d = dates.find(date => daily(date).kind === "walk")!;
  const later = new Date(d);
  later.setHours(23, 59);
  const walk = offerWalk(resident, TOWN.arrival, d);
  expect(walk).toBeTruthy();
  expect(offerWalk(resident, TOWN.arrival, later)).toEqual(walk);
  expect(offerWalk(resident, TOWN.arrival, roomDay)).toBeNull();
  saveWalk(walk!);
  expect(activeWalk(later)).toEqual(walk);
  expect(offerWalk(resident, TOWN.arrival, d)).toBeNull();
  finish(walk!.day);
  expect(activeWalk(d)).toBeNull();
  expect(offerWalk(resident, TOWN.arrival, later)).toBeNull();
});

test("either way gets a welcome, passing the landmark changes it", () => {
  const walk = dates.map(d => offerWalk(resident, TOWN.arrival, d)).find(w => w?.via)!;
  const direct = advanceWalk(walk, walk.goal.position);
  const detour = advanceWalk(walk, walk.via!.position);
  expect(detour.reply).toBeNull();
  expect(detour.walk.passed).toBe(true);
  const arrival = advanceWalk(detour.walk, walk.goal.position);
  expect(direct.reply).toBeTruthy();
  expect(arrival.reply).toBeTruthy();
  expect(arrival.reply).not.toEqual(direct.reply);
});

test("missing rooms and rooms without a matching venue have no favour", () => {
  expect(visitRoom(undefined, roomDay)).toBeNull();
  expect(visitRoom(null, roomDay)).toBeNull();
  expect(visitRoom({ ...room, entities: [] }, roomDay)).toBeNull();
});

test("a room day without an eligible venue or interior has no favour", () => {
  const { venues, interiors } = TOWN;
  try {
    TOWN.venues = [];
    expect(daily(roomDay).kind).toBeNull();
    expect(visitRoom(room, roomDay)).toBeNull();
    TOWN.venues = venues;
    TOWN.interiors = {};
    expect(daily(roomDay).kind).toBeNull();
  } finally {
    TOWN.venues = venues;
    TOWN.interiors = interiors;
  }
});

test("one change on a return visit, unlimited guesses, remembered next time", () => {
  const first = visitRoom(room, roomDay)!;
  expect(first.visit).toBeNull();
  const visit = visitRoom(room, roomDay)!.visit!;
  expect(visit.before).toEqual(first.layout);
  expect(props.filter(p => JSON.stringify(visit.before[p]) !== JSON.stringify(visit.now[p])))
    .toEqual([visit.moved]);
  const other = props.find(p => p !== visit.moved)!;
  expect(answer(visit, other).done).toBe(false);
  expect(answer(visit, other).done).toBe(false);
  expect(answer(visit, "hint").done).toBe(false);
  expect(answer(visit, "tell me").text).toContain(visit.moved);
  expect(answer(visit, visit.moved).done).toBe(true);
  expect(visitRoom(room, roomDay)).toEqual({ layout: visit.now, visit: null });
});
