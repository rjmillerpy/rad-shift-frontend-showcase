import { DIG_AHEAD, REST_EVERY, back, deeper, lurker, needsDigging, roomName, stepAt, stepCount } from "@/app/dungeon/rooms";

describe("stepAt and stepCount", () => {
  it("puts a safe room after every REST_EVERY posts", () => {
    expect(stepAt(0)).toEqual({ kind: "room", postIndex: 0 });
    expect(stepAt(REST_EVERY - 1)).toEqual({ kind: "room", postIndex: REST_EVERY - 1 });
    expect(stepAt(REST_EVERY)).toEqual({ kind: "rest", read: REST_EVERY });
    expect(stepAt(REST_EVERY + 1)).toEqual({ kind: "room", postIndex: REST_EVERY });
    expect(stepAt(2 * REST_EVERY + 1)).toEqual({ kind: "rest", read: 2 * REST_EVERY });
  });

  it("counts the safe rooms in", () => {
    expect(stepCount(0)).toBe(0);
    expect(stepCount(REST_EVERY - 1)).toBe(REST_EVERY - 1);
    expect(stepCount(REST_EVERY)).toBe(REST_EVERY + 1);
  });
});

describe("moving", () => {
  it("goes deeper up to the last step, and back to the first", () => {
    expect(deeper(0, 3)).toBe(1);
    expect(deeper(2, 3)).toBe(2);
    expect(deeper(0, 0)).toBe(0);
    expect(back(1)).toBe(0);
    expect(back(0)).toBe(0);
  });

  it("digs for more near the bottom, only when there is more", () => {
    expect(needsDigging(stepCount(10) - DIG_AHEAD, 10, true)).toBe(true);
    expect(needsDigging(0, 10, true)).toBe(false);
    expect(needsDigging(stepCount(10) - 1, 10, false)).toBe(false);
  });
});

describe("rooms", () => {
  it("names the same room the same way", () => {
    expect(roomName(4)).toBe(roomName(4));
    expect(roomName(4)).toMatch(/^The \w+ \w+$/);
  });

  it("puts a goblin in a post flagged as slop", () => {
    expect(lurker({ slop_count: 2 })).toMatch(/slop goblin/);
    expect(lurker({ slop_count: 0 })).toBeNull();
    expect(lurker({})).toBeNull();
  });
});
