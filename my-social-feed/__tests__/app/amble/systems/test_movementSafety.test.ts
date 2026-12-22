import { dashStepPixels, move, moveWithCollision, stepPixels } from "@/app/amble/systems/movement";

const origin = { x: 0, y: 0 };
const diagonal = { dx: 1, dy: -1 } as const;

test.each([stepPixels(100), dashStepPixels(150)])("normalizes a %p pixel step", (step) => {
  const straight = move(origin, { dx: 1, dy: 0 }, step);
  const free = move(origin, diagonal, step);
  const checked = moveWithCollision(origin, diagonal, step, () => false);
  expect(Math.hypot(free.x, free.y)).toBeCloseTo(straight.x);
  expect(checked.x).toBeCloseTo(free.x);
  expect(checked.y).toBeCloseTo(free.y);
  expect(origin).toEqual({ x: 0, y: 0 });
});

test("a long dash cannot cross a one-tile wall", () => {
  const end = moveWithCollision(origin, { dx: 1, dy: 0 }, dashStepPixels(500),
    (x) => x >= 32 && x < 64);
  expect(end.x).toBeGreaterThan(0);
  expect(end.x).toBeLessThan(32);
  expect(end.y).toBe(0);
});

test("diagonal movement slides along a wall without tunnelling", () => {
  const end = moveWithCollision(origin, diagonal, 128, (x) => x >= 32 && x < 64);
  expect(end.x).toBeLessThan(32);
  expect(end.y).toBeCloseTo(-128 * Math.SQRT1_2);
});

test("negative-axis steps cannot jump a blocker", () => {
  const end = moveWithCollision(origin, { dx: 0, dy: -1 }, 200,
    (_, y) => y <= -24 && y > -56);
  expect(end.y).toBeGreaterThan(-24);
});

test("invalid deltas cannot start an unbounded subdivision", () => {
  expect(moveWithCollision(origin, diagonal, Infinity, () => false)).toEqual(origin);
});
