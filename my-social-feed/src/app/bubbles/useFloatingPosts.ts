"use client";

import { useCallback, useLayoutEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import {
  enterFromEdge,
  fittingDiameter,
  restingPositions,
  scatteredCircles,
  stepCircles,
} from "./physics";
import type { Bounds, Circle } from "./physics";

export const POST_RADIUS = 74;

const MOTION_QUERY = "(prefers-reduced-motion: reduce)";
const MIN_TOPIC_DIAMETER = 64;
const MAX_TOPIC_DIAMETER = 148;
const MAX_FRAME_SECONDS = 0.15;
const GAP = 6;
const OBSTACLE_PADDING = 8;

type Options = {
  field: RefObject<HTMLDivElement | null>;
  ids: number[];
  identity: string;
  fallbackWidth: number;
  viewportHeight: number;
  mode?: "posts" | "topics";
  paused?: boolean;
  totalCount?: number;
};

type Point = { x: number; y: number };

function clearOf(
  point: Point,
  radius: number,
  others: readonly Circle[],
  except?: Circle,
) {
  return others.every((other) =>
    other === except ||
    Math.hypot(point.x - other.x, point.y - other.y)
      >= radius + other.r - 0.001,
  );
}

function validLayout(
  circles: readonly Circle[],
  obstacles: readonly Circle[],
  bounds: Bounds,
) {
  return circles.every((circle) =>
    circle.x >= circle.r - 0.001 &&
    circle.y >= circle.r - 0.001 &&
    circle.x <= bounds.w - circle.r + 0.001 &&
    circle.y <= bounds.h - circle.r + 0.001 &&
    clearOf(circle, circle.r, obstacles) &&
    clearOf(circle, circle.r, circles, circle),
  );
}

function measureObstacles(container: HTMLDivElement): Circle[] {
  const orbit = container.parentElement?.querySelector<HTMLElement>(
    ".bubble-orbit-field",
  );

  if (!orbit) return [];

  const origin = container.getBoundingClientRect();
  const result: Circle[] = [];

  const elements = orbit.querySelectorAll<HTMLElement>(
    [
      ".bubble-center-art > div:last-child",
      ".bubble-center > .bubble-more",
      ".bubble-center > .bubble-labels",
      ".bubble-orbit-art > div > button",
      ".bubble-control-caption",
    ].join(","),
  );

  for (const element of elements) {
    const rect = element.getBoundingClientRect();

    if (!rect.width || !rect.height) continue;

    const x = rect.left - origin.left + rect.width / 2;
    const y = rect.top - origin.top + rect.height / 2;

    const round = element.matches(".bubble-orbit-art > div > button") ||
      (
        element.matches(".bubble-center-art > div:last-child") &&
        Math.abs(rect.width - rect.height) < 4
      );

    const radius = round
      ? Math.max(rect.width, rect.height) / 2
      : Math.hypot(rect.width, rect.height) / 2;

    result.push({
      id: -1 - result.length,
      x,
      y,
      r: radius + OBSTACLE_PADDING,
      vx: 0,
      vy: 0,
      fixed: true,
    });
  }

  return result;
}

/**
 * Build a guaranteed separated set of candidates around the actual controls.
 * Additional rows are available when the viewport cannot accommodate every
 * post at its intended diameter.
 */
function postSlots(
  count: number,
  bounds: Bounds,
  radius: number,
  obstacles: readonly Circle[],
): Point[] {
  if (!count) return [];

  const pitch = radius * 2;
  const columns = Math.max(1, Math.floor(bounds.w / pitch));
  const spacing = columns > 1
    ? (bounds.w - pitch) / (columns - 1)
    : 0;

  const slots: Point[] = [];
  let row = 0;

  while (slots.length < count || radius + row * pitch <= bounds.h - radius) {
    const y = radius + row * pitch;

    for (let column = 0; column < columns; column++) {
      const x = columns === 1
        ? bounds.w / 2
        : radius + column * spacing;

      const point = { x, y };

      if (clearOf(point, radius, obstacles)) slots.push(point);
    }

    row++;
  }

  bounds.h = Math.max(bounds.h, row * pitch);
  return slots;
}

function makePosts(
  ids: readonly number[],
  bounds: Bounds,
  radius: number,
  obstacles: readonly Circle[],
  slots: readonly Point[],
  reduced: boolean,
): Circle[] {
  const circles = ids.map((id, index) => {
    const slot = slots[Math.floor(index * slots.length / ids.length)];
    const angle = Math.random() * Math.PI * 2;
    const speed = reduced ? 0 : 25 + Math.random() * 13;

    return {
      id,
      x: slot.x,
      y: slot.y,
      r: radius,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
    };
  });

  // Preserve the separated seed if a random candidate cannot be placed.
  // Candidates cover the entire field, including the space above and
  // alongside the centre.
  for (let pass = 0; pass < 3; pass++) {
    for (let index = 0; index < circles.length; index++) {
      const current = circles[index];

      for (let attempt = 0; attempt < 48; attempt++) {
        const seed = index * 97 + attempt * 31 + pass * 131;

        const fx = reduced
          ? (Math.sin(seed * 1.37 + 0.7) + 1) / 2
          : Math.random();

        const fy = reduced
          ? (Math.cos(seed * 2.19 + 0.3) + 1) / 2
          : Math.random();

        const candidate = {
          x: radius + fx * Math.max(0, bounds.w - radius * 2),
          y: radius + fy * Math.max(0, bounds.h - radius * 2),
        };

        if (
          clearOf(candidate, radius, obstacles) &&
          clearOf(candidate, radius, circles, current)
        ) {
          current.x = candidate.x;
          current.y = candidate.y;
          break;
        }
      }
    }
  }

  return circles;
}

export function useFloatingPosts({
  field,
  ids,
  identity,
  fallbackWidth,
  viewportHeight,
  mode = "posts",
  paused = false,
  totalCount,
}: Options) {
  const nodes = useRef(new Map<number, HTMLDivElement>());
  const circles = useRef<Circle[]>([]);
  const held = useRef(new Set<number>());
  const previousIdentity = useRef(identity);
  const lastGeometry = useRef("");
  const lastReduced = useRef<boolean | null>(null);
  const [reduced, setReduced] = useState(false);

  const idKey = ids.join(",");

  const register = useCallback((id: number, node: HTMLDivElement | null) => {
    if (node) nodes.current.set(id, node);
    else nodes.current.delete(id);
  }, []);

  const hold = useCallback((id: number, value: boolean) => {
    if (value) held.current.add(id);
    else held.current.delete(id);
  }, []);

  useLayoutEffect(() => {
    const container = field.current;
    if (!container || paused) return;

    const activeIds = idKey ? idKey.split(",").map(Number) : [];
    const activeSet = new Set(activeIds);
    const media = window.matchMedia?.(MOTION_QUERY);

    let prefersReduced = media?.matches ?? false;
    let frame: number | null = null;
    let previousTime: number | null = null;
    let stopped = false;

    let bounds: Bounds = { w: 0, h: 0 };
    let radius = POST_RADIUS;
    let diameter = POST_RADIUS * 2;
    let obstacles: Circle[] = [];
    let slots: Point[] = [];

    if (previousIdentity.current !== identity) {
      previousIdentity.current = identity;
      circles.current = [];
      held.current.clear();
      lastGeometry.current = "";
    }

    held.current.forEach((id) => {
      if (!activeSet.has(id)) held.current.delete(id);
    });

    function draw() {
      for (const p of circles.current) {
        const node = nodes.current.get(p.id);
        if (!node) continue;

        // Collision radii include half the visible gap on each side.
        const x = (p.x - diameter / 2).toFixed(2);
        const y = (p.y - diameter / 2).toFixed(2);

        node.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        node.style.setProperty("--bubble-diameter", `${diameter}px`);
      }
    }

    function measure() {
      if (!container) return "";

      const width = Math.max(
        1,
        Math.floor(container.clientWidth || fallbackWidth),
      );

      const count = Math.max(1, totalCount ?? activeIds.length);

      if (mode === "topics") {
        const availableHeight = Math.max(
          1,
          Math.floor(container.clientHeight || viewportHeight * 0.7),
        );

        const columns = Math.max(
          1,
          Math.floor(width / (MIN_TOPIC_DIAMETER + GAP)),
        );

        const height = Math.max(
          availableHeight,
          Math.ceil(count / columns) * (MIN_TOPIC_DIAMETER + GAP),
        );

        bounds = { w: width, h: height };

        const fit = fittingDiameter(count, bounds);

        diameter = Math.max(
          1,
          Math.min(
            MAX_TOPIC_DIAMETER,
            Math.max(1, width - GAP),
            Math.max(1, fit - GAP),
            Math.max(MIN_TOPIC_DIAMETER, Math.floor(fit * 0.81)),
          ),
        );

        radius = Math.min(width / 2, (diameter + GAP) / 2);
        obstacles = [];
        slots = [];

        container.style.setProperty("--field-height", `${height}px`);
      } else {
        const orbit = container.parentElement?.querySelector<HTMLElement>(
          ".bubble-orbit-field",
        );

        diameter = Math.max(
          1,
          Math.min(
            width < 440 ? 128 : POST_RADIUS * 2,
            Math.max(1, width - GAP),
          ),
        );

        radius = Math.min(width / 2, (diameter + GAP) / 2);
        obstacles = measureObstacles(container);

        const orbitHeight = orbit
          ? Math.ceil(orbit.getBoundingClientRect().height)
          : 0;

        const obstacleBottom = obstacles.reduce(
          (bottom, obstacle) => Math.max(bottom, obstacle.y + obstacle.r),
          0,
        );

        const areaHeight = Math.ceil(
          count * Math.PI * radius * radius / (width * 0.46),
        );

        bounds = {
          w: width,
          h: Math.max(
            orbitHeight,
            Math.ceil(obstacleBottom),
            areaHeight,
            Math.round(viewportHeight * 0.78),
          ),
        };

        slots = postSlots(activeIds.length, bounds, radius, obstacles);

        const height = activeIds.length ? bounds.h : orbitHeight;
        container.style.height = `${height}px`;
      }

      return JSON.stringify([
        bounds.w,
        bounds.h,
        radius,
        diameter,
        ...obstacles.map((p) => [
          Math.round(p.x * 10),
          Math.round(p.y * 10),
          Math.round(p.r * 10),
        ]),
      ]);
    }

    function freshLayout(): Circle[] {
      if (mode === "posts") {
        return makePosts(
          activeIds,
          bounds,
          radius,
          obstacles,
          slots,
          prefersReduced,
        );
      }

      if (prefersReduced) {
        const positions = restingPositions(activeIds.length, bounds, radius);

        return activeIds.map((id, index) => ({
          id,
          ...positions[index],
          r: radius,
          vx: 0,
          vy: 0,
        }));
      }

      return scatteredCircles(activeIds, bounds, radius);
    }

    function layout(forceReset = false) {
      const geometry = measure();

      const reset = forceReset ||
        geometry !== lastGeometry.current ||
        lastReduced.current !== prefersReduced ||
        circles.current.length === 0;

      lastGeometry.current = geometry;
      lastReduced.current = prefersReduced;

      if (!activeIds.length) {
        circles.current = [];
        return;
      }

      if (reset) {
        circles.current = freshLayout();
      } else {
        const next = circles.current.filter((p) => activeSet.has(p.id));
        const retained = new Set(next.map((p) => p.id));

        if (!next.length || activeIds.length - next.length > 2) {
          circles.current = freshLayout();
        } else {
          let rebuild = false;

          for (const id of activeIds) {
            if (retained.has(id)) continue;

            const occupied = [...next, ...obstacles];
            let entry = enterFromEdge(id, radius, bounds, occupied);

            if (!clearOf(entry, radius, occupied)) {
              const slot = slots.find((point) =>
                clearOf(point, radius, occupied),
              );

              if (slot) {
                entry = { ...entry, ...slot };
              } else {
                // A just-dismissed bubble leaves a known usable position.
                const vacancy = circles.current.find((old) =>
                  !activeSet.has(old.id) &&
                  clearOf(old, radius, occupied),
                );

                if (vacancy) {
                  entry = { ...entry, x: vacancy.x, y: vacancy.y };
                } else {
                  rebuild = true;
                  break;
                }
              }
            }

            if (prefersReduced) {
              entry.vx = 0;
              entry.vy = 0;
            }

            next.push(entry);
          }

          circles.current = rebuild ? freshLayout() : next;
        }
      }

      if (!validLayout(circles.current, obstacles, bounds)) {
        circles.current = freshLayout();
      }

      draw();
    }

    function stop() {
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
      previousTime = null;
    }

    function tick(time: number) {
      frame = null;

      if (stopped || document.hidden || prefersReduced) return;

      let remaining = previousTime === null
        ? 0
        : Math.max(
          0,
          Math.min(MAX_FRAME_SECONDS, (time - previousTime) / 1000),
        );

      previousTime = time;

      if (remaining > 0) {
        for (const p of circles.current) {
          p.fixed = held.current.has(p.id);
        }

        while (remaining > 0.000001) {
          const dt = Math.min(remaining, 1 / 30);
          const previous = circles.current;

          const next = stepCircles(
            [...previous, ...obstacles],
            bounds,
            dt,
            previous.map(() => Math.random() * Math.PI * 2),
          ).slice(0, previous.length);

          if (validLayout(next, obstacles, bounds)) {
            circles.current = next;
          } else {
            // A crowded chain of contacts can leave residual penetration.
            // Retain the last separated positions and the new headings.
            circles.current = previous.map((p, index) => ({
              ...p,
              vx: next[index].vx,
              vy: next[index].vy,
            }));
          }

          remaining -= dt;
        }

        draw();
      }

      frame = requestAnimationFrame(tick);
    }

    function syncAnimation() {
      stop();

      if (
        !stopped &&
        !document.hidden &&
        !prefersReduced &&
        activeIds.length &&
        typeof requestAnimationFrame === "function"
      ) {
        frame = requestAnimationFrame(tick);
      }
    }

    function motionChanged() {
      prefersReduced = media?.matches ?? false;
      setReduced(prefersReduced);
      layout(true);
      syncAnimation();
    }

    function handleResize() {
      if (stopped || !container) return;

      const geometry = measure();

      if (geometry !== lastGeometry.current) {
        layout(true);
      }
    }

    setReduced(prefersReduced);
    layout();
    syncAnimation();

    document.addEventListener("visibilitychange", syncAnimation);
    window.addEventListener("resize", handleResize);

    if (media?.addEventListener) {
      media.addEventListener("change", motionChanged);
    } else {
      media?.addListener?.(motionChanged);
    }

    const observer = typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(handleResize)
      : null;

    observer?.observe(container);

    if (mode === "posts") {
      const orbit = container.parentElement?.querySelector<HTMLElement>(
        ".bubble-orbit-field",
      );

      if (orbit) {
        observer?.observe(orbit);

        orbit.querySelectorAll(
          ".bubble-center, .bubble-center-art, .bubble-orbit-cell",
        ).forEach((element) => observer?.observe(element));
      }
    }

    return () => {
      stopped = true;
      stop();
      observer?.disconnect();
      window.removeEventListener("resize", handleResize);
      document.removeEventListener("visibilitychange", syncAnimation);

      if (media?.removeEventListener) {
        media.removeEventListener("change", motionChanged);
      } else {
        media?.removeListener?.(motionChanged);
      }
    };
  }, [
    field,
    idKey,
    identity,
    fallbackWidth,
    viewportHeight,
    mode,
    paused,
    totalCount,
  ]);

  return { register, hold, reduced };
}
