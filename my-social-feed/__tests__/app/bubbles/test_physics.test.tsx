import React, { useRef, useState } from "react";
import {
  act,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import {
  enterFromEdge,
  fittingDiameter,
  restingPositions,
  scatteredCircles,
  stepCircles,
} from "@/app/bubbles/physics";
import type { Bounds, Circle } from "@/app/bubbles/physics";
import { seededRandom } from "@/app/bubbles/orbit";
import { useFloatingPosts } from "@/app/bubbles/useFloatingPosts";
import OverviewBubble from "@/app/bubbles/OverviewBubble";

const bounds = { w: 800, h: 600 };

function circle(overrides: Partial<Circle> = {}): Circle {
  return {
    id: 1,
    x: 100,
    y: 100,
    vx: 20,
    vy: 0,
    r: 20,
    ...overrides,
  };
}

function expectSeparated(
  positions: Array<{ x: number; y: number }>,
  field: Bounds,
  radius: number,
) {
  for (let i = 0; i < positions.length; i++) {
    const a = positions[i];

    expect(a.x).toBeGreaterThanOrEqual(radius - 0.001);
    expect(a.y).toBeGreaterThanOrEqual(radius - 0.001);
    expect(a.x).toBeLessThanOrEqual(field.w - radius + 0.001);
    expect(a.y).toBeLessThanOrEqual(field.h - radius + 0.001);

    for (let j = i + 1; j < positions.length; j++) {
      const b = positions[j];

      expect(Math.hypot(a.x - b.x, a.y - b.y))
        .toBeGreaterThanOrEqual(radius * 2 - 0.001);
    }
  }
}

describe("stepCircles", () => {
  it("integrates velocity with gentle damping", () => {
    const [next] = stepCircles([circle()], bounds, 1 / 60);

    expect(next.x).toBeGreaterThan(100);
    expect(next.x).toBeLessThan(101);
    expect(next.vx).toBeGreaterThan(19);
    expect(next.vx).toBeLessThan(20);
    expect(next.y).toBe(100);
  });

  it("does not mutate the input and is deterministic", () => {
    const first = Object.freeze(circle());
    const input = Object.freeze([first]);
    const angles = [Math.PI / 2];

    const a = stepCircles(input, bounds, 1 / 60, angles);
    const b = stepCircles(input, bounds, 1 / 60, angles);

    expect(a).toEqual(b);
    expect(a[0]).not.toBe(first);
    expect(first).toEqual(circle());
  });

  it("applies explicit random drift to resting circles", () => {
    const [next] = stepCircles(
      [circle({ vx: 0, vy: 0 })],
      bounds,
      1 / 60,
      [Math.PI / 2],
    );

    expect(next.vy).toBeGreaterThan(0);
    expect(next.vx).toBeCloseTo(0);
  });

  it.each([
    ["left", { x: 20, vx: -40 }, "x", "vx", 20, 1],
    ["right", { x: 780, vx: 40 }, "x", "vx", 780, -1],
    ["top", { y: 20, vy: -40 }, "y", "vy", 20, 1],
    ["bottom", { y: 580, vy: 40 }, "y", "vy", 580, -1],
  ] as const)(
    "bounces off the %s edge",
    (_name, overrides, coordinate, velocity, expected, direction) => {
      const [next] = stepCircles([circle(overrides)], bounds, 1 / 60);

      expect(next[coordinate]).toBe(expected);
      expect(Math.sign(next[velocity])).toBe(direction);
    },
  );

  it("exchanges normal velocity in a head-on collision", () => {
    const a = circle({ x: 100, vx: 30 });
    const b = circle({ id: 2, x: 139, vx: -30 });

    const [left, right] = stepCircles([a, b], bounds, 1 / 60);

    expect(left.vx).toBeLessThan(-25);
    expect(right.vx).toBeGreaterThan(25);
    expect(right.x - left.x).toBeGreaterThanOrEqual(39.999);
    expect(left.vy).toBeCloseTo(0);
    expect(right.vy).toBeCloseTo(0);
  });

  it("preserves tangential velocity during a collision", () => {
    const a = circle({ x: 100, vx: 20, vy: 7 });
    const b = circle({ id: 2, x: 139, vx: -20, vy: 7 });

    const [left, right] = stepCircles([a, b], bounds, 0);

    expect(left.vy).toBeCloseTo(7);
    expect(right.vy).toBeCloseTo(7);
    expect(left.vx).toBeLessThan(0);
    expect(right.vx).toBeGreaterThan(0);
  });

  it("separates overlapping circles already moving apart", () => {
    const a = circle({ x: 100, vx: -10 });
    const b = circle({ id: 2, x: 130, vx: 10 });

    const [left, right] = stepCircles([a, b], bounds, 0);

    expect(left.vx).toBe(-10);
    expect(right.vx).toBe(10);
    expect(right.x - left.x).toBeCloseTo(40);
  });

  it("handles identical centres without NaN or division by zero", () => {
    const result = stepCircles(
      [circle(), circle({ id: 2 })],
      bounds,
      0,
    );

    expect(result[0].x).not.toBe(result[1].x);

    for (const p of result) {
      expect([p.x, p.y, p.vx, p.vy].every(Number.isFinite)).toBe(true);
    }
  });

  it("resolves circles of different radii", () => {
    const [a, b] = stepCircles([
      circle({ r: 15, x: 100 }),
      circle({ id: 2, r: 30, x: 130 }),
    ], bounds, 0);

    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeCloseTo(45);
  });

  it("keeps a focused circle stationary while another bounces off it", () => {
    const fixed = circle({ fixed: true, x: 100, vx: 0 });
    const moving = circle({ id: 2, x: 139, vx: -30 });

    const [a, b] = stepCircles([fixed, moving], bounds, 1 / 60);

    expect(a.x).toBe(100);
    expect(a.y).toBe(100);
    expect(b.vx).toBeGreaterThan(0);
    expect(b.x).toBeGreaterThanOrEqual(140);
  });

  it("caps long frame gaps", () => {
    const [next] = stepCircles([circle({ vx: 50 })], bounds, 120);
    expect(next.x - 100).toBeLessThanOrEqual(2.5);
  });

  it("handles a field smaller than a circle", () => {
    const [next] = stepCircles([circle()], { w: 25, h: 30 }, 1 / 60);

    expect(next).toMatchObject({
      x: 12.5,
      y: 15,
      vx: 0,
      vy: 0,
    });
  });

  it("handles an empty field", () => {
    expect(stepCircles([], bounds, 1 / 60)).toEqual([]);
  });

  it("keeps forty circles finite and inside the walls over many frames", () => {
    const rand = seededRandom(42);
    const field = { w: 1200, h: 900 };

    let circles = Array.from({ length: 40 }, (_, i) =>
      circle({
        id: i,
        x: 60 + (i % 8) * 145,
        y: 60 + Math.floor(i / 8) * 160,
        r: 42,
        vx: (rand() - 0.5) * 80,
        vy: (rand() - 0.5) * 80,
      }),
    );

    for (let frame = 0; frame < 600; frame++) {
      circles = stepCircles(
        circles,
        field,
        1 / 60,
        circles.map(() => rand() * Math.PI * 2),
      );
    }

    for (const p of circles) {
      expect([p.x, p.y, p.vx, p.vy].every(Number.isFinite)).toBe(true);
      expect(p.x).toBeGreaterThanOrEqual(p.r);
      expect(p.y).toBeGreaterThanOrEqual(p.r);
      expect(p.x).toBeLessThanOrEqual(field.w - p.r);
      expect(p.y).toBeLessThanOrEqual(field.h - p.r);
    }
  });

  it("moves a freely floating bubble visibly over 1.5 seconds", () => {
    const random = seededRandom(81);
    const initial = circle({ x: 300, y: 300, vx: 32, vy: 0 });

    let current = [initial];

    for (let frame = 0; frame < 90; frame++) {
      current = stepCircles(
        current,
        bounds,
        1 / 60,
        [random() * Math.PI * 2],
      );
    }

    const distance = Math.hypot(
      current[0].x - initial.x,
      current[0].y - initial.y,
    );

    expect(distance).toBeGreaterThan(25);
    expect(distance).toBeLessThanOrEqual(60.01);
  });

  it("continues floating after prolonged damping", () => {
    const random = seededRandom(512);
    let current = [circle({ x: 400, y: 300, vx: 0, vy: 0 })];

    let distance = 0;

    for (let frame = 0; frame < 3600; frame++) {
      const previous = current[0];

      current = stepCircles(
        current,
        bounds,
        1 / 60,
        [random() * Math.PI * 2],
      );

      if (frame >= 3000) {
        distance += Math.hypot(
          current[0].x - previous.x,
          current[0].y - previous.y,
        );
      }
    }

    expect(distance).toBeGreaterThan(180);
  });

  it("resumes a held bubble without losing its velocity", () => {
    const initial = circle({ fixed: true, vx: 32, vy: 8 });

    const [held] = stepCircles(
      [initial],
      bounds,
      1 / 60,
      [Math.PI],
    );

    expect(held).toEqual(initial);

    const [released] = stepCircles(
      [{ ...held, fixed: false }],
      bounds,
      1 / 60,
      [0],
    );

    expect(released.x).toBeGreaterThan(held.x);
    expect(released.y).toBeGreaterThan(held.y);
  });
});

describe("restingPositions", () => {
  it("produces a deterministic, separated layout", () => {
    const positions = restingPositions(6, bounds, 60);

    expect(positions).toHaveLength(6);
    expect(positions).toEqual(restingPositions(6, bounds, 60));
    expectSeparated(positions, bounds, 60);
  });

  it("returns no positions for an empty feed", () => {
    expect(restingPositions(0, bounds, 60)).toEqual([]);
  });

  it.each([
    { w: 370, h: 480 },
    { w: 370, h: 350 },
    { w: 760, h: 520 },
    { w: 1040, h: 630 },
  ])("fits twenty stationary topics within $w × $h", (field) => {
    const diameter = fittingDiameter(20, field);
    const radius = Math.floor(diameter * 0.82) / 2;

    expect(radius).toBeGreaterThan(0);

    const positions = restingPositions(20, field, radius);

    expect(positions).toHaveLength(20);
    expectSeparated(positions, field, radius);
  });

  it("shrinks topic bubbles to fit a phone", () => {
    const phone = fittingDiameter(20, { w: 370, h: 470 });
    const desktop = fittingDiameter(20, { w: 1040, h: 650 });

    expect(phone).toBeLessThan(desktop);
    expect(phone).toBeGreaterThanOrEqual(64);
  });
});

describe("scatteredCircles", () => {
  it("starts with scattered, non-overlapping centres and visible speeds", () => {
    const ids = Array.from({ length: 12 }, (_, i) => i + 1);
    const field = { w: 1000, h: 660 };
    const radius = 70;

    const result = scatteredCircles(ids, field, radius, seededRandom(42));
    const resting = restingPositions(ids.length, field, radius);

    expect(result).toHaveLength(ids.length);
    expectSeparated(result, field, radius);

    expect(result.some((p, index) =>
      Math.hypot(
        p.x - resting[index].x,
        p.y - resting[index].y,
      ) > 80,
    )).toBe(true);

    for (const p of result) {
      expect(Math.hypot(p.vx, p.vy)).toBeGreaterThanOrEqual(24.99);
      expect(Math.hypot(p.vx, p.vy)).toBeLessThanOrEqual(38.01);
    }
  });

  it("uses the supplied random source reproducibly", () => {
    const ids = [1, 2, 3, 4, 5];

    const a = scatteredCircles(ids, bounds, 42, seededRandom(1));
    const b = scatteredCircles(ids, bounds, 42, seededRandom(1));
    const c = scatteredCircles(ids, bounds, 42, seededRandom(2));

    expect(a).toEqual(b);
    expect(a).not.toEqual(c);
  });

  it("does not confine a bubble to its original cell", () => {
    let current = [
      circle({ x: 70, y: 200, vx: 35, vy: 0 }),
    ];

    for (let frame = 0; frame < 600; frame++) {
      current = stepCircles(current, bounds, 1 / 60, [0]);
    }

    expect(current[0].x).toBeGreaterThan(300);
  });
});

describe("enterFromEdge", () => {
  it("spawns on a wall with an inward velocity", () => {
    const p = enterFromEdge(9, 40, bounds, []);

    const inward =
      (p.x === 40 && p.vx > 0) ||
      (p.x === bounds.w - 40 && p.vx < 0) ||
      (p.y === 40 && p.vy > 0) ||
      (p.y === bounds.h - 40 && p.vy < 0);

    expect(inward).toBe(true);
    expect(p.id).toBe(9);
  });

  it("prefers an unoccupied edge", () => {
    const existing = [circle({ x: 40, y: 40, r: 40 })];
    const p = enterFromEdge(2, 40, bounds, existing);

    expect(Math.hypot(p.x - 40, p.y - 40)).toBeGreaterThan(80);
  });
});

function FloatingHarness({
  mode,
  paused = false,
}: {
  mode: "posts" | "topics";
  paused?: boolean;
}) {
  const field = useRef<HTMLDivElement>(null);
  const [ids, setIds] = useState([1, 2, 3]);

  const { register, hold, reduced } = useFloatingPosts({
    field,
    ids,
    identity: mode,
    mode,
    paused,
    fallbackWidth: 900,
    viewportHeight: 700,
    totalCount: 3,
  });

  return (
    <div ref={field} data-testid="field" data-reduced={reduced}>
      {ids.map((id) => (
        <div
          key={id}
          ref={(node) => register(id, node)}
          data-testid={`circle-${id}`}
          onMouseEnter={() => hold(id, true)}
          onMouseLeave={() => hold(id, false)}
          onFocus={() => hold(id, true)}
          onBlur={() => hold(id, false)}
        >
          <button
            type="button"
            onClick={() => setIds((old) => old.filter((v) => v !== id))}
          >
            remove {id}
          </button>
        </div>
      ))}
    </div>
  );
}

describe("shared floating animation", () => {
  const originalRAF = window.requestAnimationFrame;
  const originalCAF = window.cancelAnimationFrame;
  const originalMedia = window.matchMedia;

  let callbacks: Map<number, FrameRequestCallback>;
  let nextId: number;
  let now: number;
  let reduce: boolean;
  let listeners: Set<() => void>;

  function frames(count: number) {
    act(() => {
      for (let index = 0; index < count; index++) {
        now += 1000 / 60;

        const pending = Array.from(callbacks.values());
        callbacks.clear();

        pending.forEach((callback) => callback(now));
      }
    });
  }

  beforeEach(() => {
    callbacks = new Map();
    nextId = 0;
    now = 0;
    reduce = false;
    listeners = new Set();

    window.requestAnimationFrame = (callback) => {
      const id = ++nextId;
      callbacks.set(id, callback);
      return id;
    };

    window.cancelAnimationFrame = (id) => {
      callbacks.delete(id);
    };

    window.matchMedia = jest.fn().mockImplementation((query: string) => ({
      media: query,
      get matches() {
        return query.includes("reduced-motion") && reduce;
      },
      addEventListener: (_event: string, listener: () => void) => {
        listeners.add(listener);
      },
      removeEventListener: (_event: string, listener: () => void) => {
        listeners.delete(listener);
      },
    }));
  });

  afterEach(() => {
    window.requestAnimationFrame = originalRAF;
    window.cancelAnimationFrame = originalCAF;
    window.matchMedia = originalMedia;
    jest.restoreAllMocks();
  });

  it.each(["posts", "topics"] as const)(
    "moves %s and pauses individual bubbles on hover and focus",
    (mode) => {
      render(<FloatingHarness mode={mode} />);

      const first = screen.getByTestId("circle-1");
      const second = screen.getByTestId("circle-2");

      frames(2);

      const initial = first.style.transform;
      frames(30);

      expect(first.style.transform).not.toBe(initial);

      fireEvent.mouseEnter(first);

      const held = first.style.transform;
      const other = second.style.transform;

      frames(45);

      expect(first.style.transform).toBe(held);
      expect(second.style.transform).not.toBe(other);

      fireEvent.mouseLeave(first);
      frames(20);

      expect(first.style.transform).not.toBe(held);

      fireEvent.focus(first);

      const focused = first.style.transform;
      frames(30);

      expect(first.style.transform).toBe(focused);

      fireEvent.blur(first);
      frames(20);

      expect(first.style.transform).not.toBe(focused);
    },
  );

  it.each(["posts", "topics"] as const)(
    "keeps %s still with reduced motion",
    (mode) => {
      reduce = true;
      render(<FloatingHarness mode={mode} />);

      const first = screen.getByTestId("circle-1");
      const initial = first.style.transform;

      expect(initial).toContain("translate3d");
      expect(screen.getByTestId("field")).toHaveAttribute("data-reduced", "true");
      expect(callbacks.size).toBe(0);

      frames(120);

      expect(first.style.transform).toBe(initial);
    },
  );

  it("responds to live reduced-motion changes", () => {
    render(<FloatingHarness mode="topics" />);

    frames(10);

    act(() => {
      reduce = true;
      listeners.forEach((listener) => listener());
    });

    const first = screen.getByTestId("circle-1");
    const resting = first.style.transform;

    expect(callbacks.size).toBe(0);

    frames(60);
    expect(first.style.transform).toBe(resting);

    act(() => {
      reduce = false;
      listeners.forEach((listener) => listener());
    });

    frames(30);

    expect(first.style.transform).not.toBe(resting);
  });

  it("keeps surviving topics in place after a dismissal", () => {
    render(<FloatingHarness mode="topics" />);

    frames(10);

    const second = screen.getByTestId("circle-2");
    const previous = second.style.transform;

    fireEvent.click(screen.getByRole("button", { name: "remove 1" }));

    expect(screen.queryByTestId("circle-1")).not.toBeInTheDocument();
    expect(second.style.transform).toBe(previous);
  });

  it("does not run a hidden overview simulation", () => {
    const { rerender, unmount } = render(
      <FloatingHarness mode="topics" />,
    );

    frames(10);
    expect(callbacks.size).toBe(1);

    rerender(<FloatingHarness mode="topics" paused />);

    expect(callbacks.size).toBe(0);

    rerender(<FloatingHarness mode="topics" />);

    expect(callbacks.size).toBe(1);

    unmount();

    expect(callbacks.size).toBe(0);
  });
});

describe("overview bubble interactions", () => {
  const bubble = {
    label: "Technology",
    color: "#e74c3c",
    isFeed: false,
    size: 80,
    x: 100,
    y: 100,
    vx: 25,
    vy: 15,
  };

  function setup() {
    const onClick = jest.fn();
    const onPop = jest.fn();
    const hold = jest.fn();

    render(
      <OverviewBubble
        id={4}
        bubble={bubble}
        dimIfZoomed={false}
        onClick={onClick}
        onPop={onPop}
        hold={hold}
      />,
    );

    const topic = screen.getByRole("button", { name: "Technology" });

    return { topic, onClick, onPop, hold };
  }

  it("opens a topic on an ordinary click", () => {
    const { topic, onClick, onPop } = setup();

    fireEvent.click(topic);

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onPop).not.toHaveBeenCalled();
  });

  it("exposes a separate pop button on hover", () => {
    const { topic, onClick, onPop, hold } = setup();

    fireEvent.mouseEnter(topic);

    expect(hold).toHaveBeenCalledWith(4, true);

    fireEvent.click(
      screen.getByRole("button", { name: "pop topic Technology" }),
    );

    expect(onPop).toHaveBeenCalledTimes(1);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("reveals the pop button for keyboard users", () => {
    const { topic, onPop } = setup();

    fireEvent.focus(topic);

    const pop = screen.getByRole("button", {
      name: "pop topic Technology",
    });

    expect(pop).toHaveClass("bubble-rim-action");
    fireEvent.click(pop);

    expect(onPop).toHaveBeenCalledTimes(1);
  });

  it("supports Delete without opening the topic", () => {
    const { topic, onClick, onPop } = setup();

    fireEvent.keyDown(topic, { key: "Delete" });

    expect(onPop).toHaveBeenCalledTimes(1);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("retains a hold when focus moves between the two controls", () => {
    const { topic, hold } = setup();

    fireEvent.focus(topic);

    const pop = screen.getByRole("button", {
      name: "pop topic Technology",
    });

    fireEvent.blur(topic, { relatedTarget: pop });
    fireEvent.focus(pop);

    expect(hold).toHaveBeenLastCalledWith(4, true);
  });
});
