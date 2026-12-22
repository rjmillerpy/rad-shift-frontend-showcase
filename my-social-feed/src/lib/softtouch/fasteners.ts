export const CORNERS = ["tl", "tr", "bl", "br"] as const;

export type Corner = (typeof CORNERS)[number];
export type Point = readonly [number, number];

export interface Box {
  l: number;
  t: number;
  r: number;
  b: number;
}

export interface Shape {
  w: number;
  h: number;
  radii: readonly [Point, Point, Point, Point];
  polygon?: readonly Point[];
  evenOdd?: boolean;
}

export interface Hardware {
  size: number;
  inset: number;
  pad: number;
}

export interface Placement {
  corner: Corner;
  x: number;
  y: number;
  box: Box;
}

export interface PlanOptions {
  shape: Shape;
  hardware: Hardware;
  obstacles?: readonly Box[];
  housing?: boolean;
  rail?: boolean;
  four?: boolean;
  outer?: {
    shape: Shape;
    x: number;
    y: number;
  };
}

export function splitGeometry(value: string, comma = false): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;

  for (let index = 0; index < value.length; index++) {
    const character = value[index];

    if (character === "(") depth++;
    else if (character === ")") depth--;
    else if (depth === 0 && (comma ? character === "," : /\s/.test(character))) {
      const part = value.slice(start, index).trim();
      if (part) parts.push(part);
      start = index + 1;
    }
  }

  const last = value.slice(start).trim();
  if (last) parts.push(last);
  return parts;
}

export function geometryLength(value: string, base: number): number {
  let text = value.trim();

  if (/^calc\(.+\)$/.test(text)) {
    text = text.slice(5, -1).trim();
  }

  text = text.replace(/\s+/g, "");
  const terms = text.match(/[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:px|%)?/g);
  if (!terms || terms.join("") !== text) return Number.NaN;

  let result = 0;
  for (const term of terms) {
    const number = Number.parseFloat(term);
    if (term.endsWith("%")) result += number * base / 100;
    else if (term.endsWith("px") || number === 0) result += number;
    else return Number.NaN;
  }

  return result;
}

export function makeShape(
  w: number,
  h: number,
  cornerValues: readonly [string, string, string, string],
  clipPath = "none",
): Shape | null {
  if (!(w > 0 && h > 0) || !Number.isFinite(w + h)) return null;

  const radii: [number, number][] = [];

  for (const value of cornerValues) {
    const parts = splitGeometry(value);
    if (parts.length < 1 || parts.length > 2) return null;

    const x = geometryLength(parts[0], w);
    const y = geometryLength(parts[1] ?? parts[0], h);

    if (!Number.isFinite(x + y) || x < 0 || y < 0) return null;
    radii.push([x, y]);
  }

  const [a, b, c, d] = radii;
  const scale = Math.min(
    1,
    w / (a[0] + b[0]),
    w / (d[0] + c[0]),
    h / (a[1] + d[1]),
    h / (b[1] + c[1]),
  );

  for (const radius of radii) {
    radius[0] *= scale;
    radius[1] *= scale;
  }

  let polygon: Point[] | undefined;
  let evenOdd = false;

  if (clipPath && clipPath !== "none") {
    const match = clipPath.match(/^polygon\((.*)\)$/);
    if (!match) return null;

    const points = splitGeometry(match[1], true);
    if (/^(evenodd|nonzero)$/.test(points[0])) {
      evenOdd = points.shift() === "evenodd";
    }

    polygon = [];

    for (const point of points) {
      const pair = splitGeometry(point);
      if (pair.length !== 2) return null;

      const x = geometryLength(pair[0], w);
      const y = geometryLength(pair[1], h);
      if (!Number.isFinite(x + y)) return null;
      polygon.push([x, y]);
    }

    if (polygon.length < 3) return null;
  }

  return {
    w,
    h,
    radii: [a, b, c, d],
    polygon,
    evenOdd,
  };
}

function insideRounded(shape: Shape, x: number, y: number): boolean {
  const { w, h, radii } = shape;
  if (x < 0 || y < 0 || x > w || y > h) return false;

  const distances: Point[] = [
    [x, y],
    [w - x, y],
    [w - x, h - y],
    [x, h - y],
  ];

  return radii.every(([rx, ry], index) => {
    const [u, v] = distances[index];
    return !(rx && ry && u < rx && v < ry &&
      ((rx - u) / rx) ** 2 + ((ry - v) / ry) ** 2 > 1);
  });
}

function crossesBox(a: Point, b: Point, box: Box): boolean {
  let lo = 0;
  let hi = 1;

  const limits: Point[] = [
    [a[0] - b[0], a[0] - box.l],
    [b[0] - a[0], box.r - a[0]],
    [a[1] - b[1], a[1] - box.t],
    [b[1] - a[1], box.b - a[1]],
  ];

  for (const [p, q] of limits) {
    if (p === 0) {
      if (q < 0) return false;
      continue;
    }

    const u = q / p;
    if (p < 0) lo = Math.max(lo, u);
    else hi = Math.min(hi, u);

    if (lo > hi) return false;
  }

  return true;
}

export function containsBox(shape: Shape, box: Box): boolean {
  const { l, t, r, b } = box;
  if (![l, t, r, b].every(Number.isFinite) || l > r || t > b) return false;

  for (const [x, y] of [[l, t], [r, t], [r, b], [l, b]]) {
    if (!insideRounded(shape, x, y)) return false;
  }

  const points = shape.polygon;
  if (!points) return true;

  const x = (l + r) / 2;
  const y = (t + b) / 2;
  let winding = 0;

  for (let index = 0; index < points.length; index++) {
    const a = points[index];
    const z = points[(index + 1) % points.length];

    if (crossesBox(a, z, box)) return false;

    const cross =
      (z[0] - a[0]) * (y - a[1]) -
      (x - a[0]) * (z[1] - a[1]);

    if (a[1] <= y && z[1] > y && cross > 0) winding++;
    if (a[1] > y && z[1] <= y && cross < 0) winding--;
  }

  return shape.evenOdd
    ? Math.abs(winding) % 2 === 1
    : winding !== 0;
}

export function intersects(a: Box, b: Box, gap = 0): boolean {
  return a.l < b.r + gap &&
    a.r > b.l - gap &&
    a.t < b.b + gap &&
    a.b > b.t - gap;
}

export function expandBox(box: Box, amount: number): Box {
  return {
    l: box.l - amount,
    t: box.t - amount,
    r: box.r + amount,
    b: box.b + amount,
  };
}

export function planFasteners({
  shape,
  hardware,
  obstacles = [],
  housing = false,
  rail = false,
  four = false,
  outer,
}: PlanOptions): Placement[] {
  const { w, h } = shape;
  const { size, pad } = hardware;
  const inset = Math.max(6, hardware.inset);

  if (!Number.isFinite(size + pad + inset) || size <= 0 || pad < 0) {
    return [];
  }

  const guard = inset + 1;
  const shift = size * 0.06;
  const span = size + pad + Math.max(pad, shift);

  if (w < span + 2 * guard || h < span + 2 * guard) return [];

  const maxX = Math.floor(Math.min(
    housing ? 23 : rail ? 12 : 10,
    w * 0.32 - guard - span / 2,
    w / 2 - guard - span - 3,
  ));

  const maxY = Math.floor(Math.min(
    housing ? 12 : 10,
    h * 0.36 - guard - span / 2,
    h / 2 - guard - span / 2 - 2,
  ));

  if (maxX < 0 || maxY < 0) return [];

  function candidate(corner: Corner, u: number, v: number): Placement | null {
    const l = corner[1] === "r" ? w - guard - span - u : guard + u;
    const t = corner[0] === "b" ? h - guard - span - v : guard + v;
    const box = { l, t, r: l + span, b: t + span };

    if (!containsBox(shape, expandBox(box, guard))) return null;

    if (outer) {
      const translated = {
        l: box.l + outer.x,
        t: box.t + outer.y,
        r: box.r + outer.x,
        b: box.b + outer.y,
      };

      if (!containsBox(outer.shape, expandBox(translated, guard))) {
        return null;
      }
    }

    if (obstacles.some((other) => intersects(box, other, housing ? 1 : 2))) {
      return null;
    }

    return { corner, x: l + pad, y: t + pad, box };
  }

  const patterns: Corner[][] = four || housing
    ? [["tl", "tr", "bl", "br"], ["tl", "br"], ["tr", "bl"]]
    : [["tl", "br"], ["tr", "bl"]];

  for (const pattern of patterns) {
    let best: Placement[] = [];
    let bestScore = Infinity;

    for (let v = 0; v <= maxY; v++) {
      for (let u = 0; u <= maxX; u++) {
        const score = u * u + v * v + Math.abs(u - v) * 0.35;
        if (score >= bestScore) continue;

        const group: Placement[] = [];

        for (const corner of pattern) {
          const next = candidate(corner, u, v);
          if (!next || group.some((other) => intersects(next.box, other.box, 7))) {
            break;
          }
          group.push(next);
        }

        if (group.length === pattern.length) {
          best = group;
          bestScore = score;
        }
      }
    }

    if (best.length) return best;
  }

  return [];
}
