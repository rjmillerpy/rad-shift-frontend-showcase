import {
  directionFromKeys,
  move,
  moveWithCollision,
  stepPixels,
  type KeysDown,
  type Position,
} from "@/app/amble/systems/movement";
import { AVATAR_SPEED_PX_PER_S, MS_PER_SECOND } from "@/app/amble/data/constants";
import {
  advanceWalk,
  facingFromDisplacement,
  idleFrame,
  initialWalkState,
  isAvatarFacing,
  WALK_FRAME_MS,
} from "@/app/amble/systems/avatarWalk";
import {
  AVATAR_DIRECTIONS,
  FRAMES_PER_DIRECTION,
} from "@/app/amble/character/constants";

const noKeys: KeysDown = { left: false, right: false, up: false, down: false };

describe("directionFromKeys", () => {
  it.each<[string, KeysDown, -1 | 0 | 1, -1 | 0 | 1]>([
    ["nothing pressed", noKeys, 0, 0],
    ["right", { ...noKeys, right: true }, 1, 0],
    ["left", { ...noKeys, left: true }, -1, 0],
    ["up", { ...noKeys, up: true }, 0, -1],
    ["down", { ...noKeys, down: true }, 0, 1],
    ["down-right", { ...noKeys, down: true, right: true }, 1, 1],
    ["up-left", { ...noKeys, up: true, left: true }, -1, -1],
    ["opposing horiz cancels", { ...noKeys, left: true, right: true }, 0, 0],
    ["opposing vert cancels", { ...noKeys, up: true, down: true }, 0, 0],
    ["all four cancel", { left: true, right: true, up: true, down: true }, 0, 0],
  ])("%s → dx=%i dy=%i", (_name, keys, dx, dy) => {
    expect(directionFromKeys(keys)).toEqual({ dx, dy });
  });
});

describe("stepPixels", () => {
  it("returns AVATAR_SPEED_PX_PER_S over exactly one second", () => {
    expect(stepPixels(MS_PER_SECOND)).toBe(AVATAR_SPEED_PX_PER_S);
  });

  it("scales linearly with the frame delta", () => {
    const halfSec = stepPixels(MS_PER_SECOND / 2);
    expect(halfSec).toBe(AVATAR_SPEED_PX_PER_S / 2);
  });

  it("returns 0 for a 0ms delta", () => {
    expect(stepPixels(0)).toBe(0);
  });
});

describe("move", () => {
  it("returns a new object — does not mutate input (rule 12)", () => {
    const start = { x: 10, y: 10 };
    const next = move(start, { dx: 1, dy: 0 }, 5);
    expect(next).toEqual({ x: 15, y: 10 });
    expect(start).toEqual({ x: 10, y: 10 });
    expect(next).not.toBe(start);
  });

  it.each<[string, Position, { dx: -1 | 0 | 1; dy: -1 | 0 | 1 }, number, Position]>([
    ["no direction", { x: 100, y: 200 }, { dx: 0, dy: 0 }, 10, { x: 100, y: 200 }],
    ["right", { x: 0, y: 0 }, { dx: 1, dy: 0 }, 25, { x: 25, y: 0 }],
    ["up", { x: 0, y: 100 }, { dx: 0, dy: -1 }, 30, { x: 0, y: 70 }],
    ["diagonal", { x: 50, y: 50 }, { dx: -1, dy: 1 }, 10,
      { x: 50 - 10 * Math.SQRT1_2, y: 50 + 10 * Math.SQRT1_2 }],
  ])("%s", (_name, pos, dir, step, expected) => {
    expect(move(pos, dir, step)).toEqual(expected);
  });

  it("travels the same distance diagonally as it does along one axis", () => {
    const start = { x: 50, y: 50 };
    const end = move(start, { dx: 1, dy: 1 }, 10);
    expect(Math.hypot(end.x - start.x, end.y - start.y)).toBeCloseTo(10, 10);
  });
});

describe("moveWithCollision", () => {
  const nothingBlocked = () => false;
  const everythingBlocked = () => true;
  const diagonalEnd = 10 + 5 * Math.SQRT1_2;

  it("acts like plain move when nothing is blocked", () => {
    const result = moveWithCollision({ x: 10, y: 10 }, { dx: 1, dy: 1 }, 5, nothingBlocked);
    expect(result).toEqual({ x: diagonalEnd, y: diagonalEnd });
    expect(result).toEqual(move({ x: 10, y: 10 }, { dx: 1, dy: 1 }, 5));
  });

  it("stays put when the destination is blocked in both axes", () => {
    expect(moveWithCollision({ x: 10, y: 10 }, { dx: 1, dy: 1 }, 5, everythingBlocked))
      .toEqual({ x: 10, y: 10 });
  });

  it("slides along the y axis when only x is blocked (into a wall)", () => {
    const blockX = (x: number, _y: number) => x >= 13;
    const result = moveWithCollision({ x: 10, y: 10 }, { dx: 1, dy: 1 }, 5, blockX);
    expect(result).toEqual({ x: 10, y: diagonalEnd });
    expect(blockX(result.x, result.y)).toBe(false);
  });

  it("slides along the x axis when only y is blocked (into a ceiling)", () => {
    const blockY = (_x: number, y: number) => y >= 13;
    const result = moveWithCollision({ x: 10, y: 10 }, { dx: 1, dy: 1 }, 5, blockY);
    expect(result).toEqual({ x: diagonalEnd, y: 10 });
    expect(blockY(result.x, result.y)).toBe(false);
  });

  it("does not tunnel through a wall during a large movement step", () => {
    const wall = (x: number, _y: number) => x >= 32 && x < 64;
    const result = moveWithCollision({ x: 10, y: 10 }, { dx: 1, dy: 0 }, 96, wall);
    expect(result.x).toBeGreaterThan(10);
    expect(result.x).toBeLessThan(32);
    expect(result.y).toBe(10);
    expect(wall(result.x, result.y)).toBe(false);
  });
});

describe("avatar walk cycle", () => {
  it("assigns four consecutive frames to each direction", () => {
    AVATAR_DIRECTIONS.forEach((facing, index) => {
      expect(initialWalkState(facing)).toEqual({
        facing,
        elapsedMs: 0,
        frame: index * FRAMES_PER_DIRECTION,
      });
    });
  });

  it("walks at eight frames per second with alternating strides", () => {
    expect(WALK_FRAME_MS).toBe(125);

    let state = advanceWalk(initialWalkState(), "south", true, 0, false);
    expect(state.frame).toBe(1);

    state = advanceWalk(state, "south", true, 124, false);
    expect(state.frame).toBe(1);

    state = advanceWalk(state, "south", true, 1, false);
    expect(state.frame).toBe(2);

    state = advanceWalk(state, "south", true, 125, false);
    expect(state.frame).toBe(3);

    state = advanceWalk(state, "south", true, 125, false);
    expect(state.frame).toBe(2);

    state = advanceWalk(state, "south", true, 125, false);
    expect(state.frame).toBe(1);
    expect(state.elapsedMs).toBe(0);
  });

  it("does not advance while stationary and resets the elapsed time", () => {
    const walking = advanceWalk(initialWalkState(), "east", true, 260, false);
    expect(walking.frame).toBe(idleFrame("east") + 3);

    const stopped = advanceWalk(walking, "east", false, 16, false);
    expect(stopped).toEqual(initialWalkState("east"));

    const later = advanceWalk(stopped, "east", false, 10000, false);
    expect(later).toBe(stopped);

    const restarted = advanceWalk(later, "east", true, 16, false);
    expect(restarted.frame).toBe(idleFrame("east") + 1);
  });

  it("changes facing independently of movement", () => {
    const state = advanceWalk(initialWalkState(), "north", false, 500, false);
    expect(state).toEqual(initialWalkState("north"));
  });

  it("keeps the direction and suppresses steps under reduced motion", () => {
    let state = advanceWalk(initialWalkState(), "east", true, 270, false);
    expect(state.frame).not.toBe(idleFrame("east"));

    for (const facing of AVATAR_DIRECTIONS) {
      state = advanceWalk(state, facing, true, 270, true);
      expect(state).toEqual(initialWalkState(facing));
    }

    const resumed = advanceWalk(state, "north", true, 16, false);
    expect(resumed.frame).toBe(idleFrame("north") + 1);
  });

  it("stays idle when collision prevents displacement", () => {
    const start = { x: 12, y: 16 };
    const next = moveWithCollision(start, { dx: 1, dy: 0 }, 10, () => true);
    const moving = next.x !== start.x || next.y !== start.y;

    const state = advanceWalk(initialWalkState(), "east", moving, 250, false);
    expect(state).toEqual(initialWalkState("east"));
  });

  it("handles elapsed time independently of render frame rate", () => {
    let smallSteps = initialWalkState("west");

    for (let i = 0; i < 20; i += 1) {
      smallSteps = advanceWalk(smallSteps, "west", true, 16, false);
    }

    const largeStep = advanceWalk(initialWalkState("west"), "west", true, 320, false);
    expect(smallSteps).toEqual(largeStep);
  });

  it("keeps actor clocks independent", () => {
    const initial = initialWalkState("west");
    const first = advanceWalk(initial, "west", true, 250, false);
    const second = advanceWalk(initial, "west", true, 25, false);

    expect(first.frame).not.toBe(second.frame);
    expect(initial).toEqual(initialWalkState("west"));
  });

  it("derives resident directions and retains the last facing at rest", () => {
    expect(facingFromDisplacement("south", 1, 0)).toBe("east");
    expect(facingFromDisplacement("south", -1, 0)).toBe("west");
    expect(facingFromDisplacement("east", 0, -1)).toBe("north");
    expect(facingFromDisplacement("north", 0, 1)).toBe("south");
    expect(facingFromDisplacement("west", 0, 0)).toBe("west");
    expect(isAvatarFacing("north")).toBe(true);
    expect(isAvatarFacing("unknown")).toBe(false);
  });

  it("ignores invalid and negative time deltas", () => {
    const current = advanceWalk(initialWalkState(), "south", true, 100, false);

    for (const delta of [NaN, Infinity, -100]) {
      expect(advanceWalk(current, "south", true, delta, false)).toEqual(current);
    }
  });
});
