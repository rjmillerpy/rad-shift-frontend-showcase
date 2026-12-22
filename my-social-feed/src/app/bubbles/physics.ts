export type Circle = {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  fixed?: boolean;
};

export type Bounds = {
  w: number;
  h: number;
};

const RESTITUTION = 0.96;
const DAMPING = 0.09;
const DRIFT = 3.8;
const MIN_SPEED = 22;
const MAX_SPEED = 40;
const MAX_STEP = 0.05;
const SOLVER_PASSES = 24;
const CONTACT_EPSILON = 0.0001;

function constrain(p: Circle, bounds: Bounds) {
  // Fixed circles include measured DOM obstacles. Their exact positions
  // must survive even when their padded radii extend beyond a field edge.
  if (p.fixed) return;

  if (bounds.w <= p.r * 2) {
    p.x = bounds.w / 2;
    p.vx = 0;
  } else {
    if (p.x <= p.r) p.vx = Math.abs(p.vx);
    if (p.x >= bounds.w - p.r) p.vx = -Math.abs(p.vx);
    p.x = Math.max(p.r, Math.min(bounds.w - p.r, p.x));
  }

  if (bounds.h <= p.r * 2) {
    p.y = bounds.h / 2;
    p.vy = 0;
  } else {
    if (p.y <= p.r) p.vy = Math.abs(p.vy);
    if (p.y >= bounds.h - p.r) p.vy = -Math.abs(p.vy);
    p.y = Math.max(p.r, Math.min(bounds.h - p.r, p.y));
  }
}

function collide(a: Circle, b: Circle): number {
  if (a.fixed && b.fixed) return 0;

  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const minimum = a.r + b.r;
  const squared = dx * dx + dy * dy;

  if (squared >= minimum * minimum) return 0;

  const distance = Math.sqrt(squared);
  const nx = distance ? dx / distance : 1;
  const ny = distance ? dy / distance : 0;
  const penetration = minimum - distance;

  const invA = a.fixed ? 0 : 1;
  const invB = b.fixed ? 0 : 1;
  const inverseMass = invA + invB;
  const correction = penetration / inverseMass;

  a.x -= nx * correction * invA;
  a.y -= ny * correction * invA;
  b.x += nx * correction * invB;
  b.y += ny * correction * invB;

  const closingSpeed =
    (a.vx * invA - b.vx * invB) * nx +
    (a.vy * invA - b.vy * invB) * ny;

  if (closingSpeed > 0) {
    const impulse = (1 + RESTITUTION) * closingSpeed / inverseMass;

    a.vx -= impulse * nx * invA;
    a.vy -= impulse * ny * invA;
    b.vx += impulse * nx * invB;
    b.vy += impulse * ny * invB;
  }

  return penetration;
}

function maintainSpeed(p: Circle, angle: number, dt: number) {
  const speed = Math.hypot(p.vx, p.vy);

  if (speed < 0.001) {
    p.vx = Math.cos(angle) * MIN_SPEED;
    p.vy = Math.sin(angle) * MIN_SPEED;
    return;
  }

  const target = speed < MIN_SPEED
    ? Math.min(MIN_SPEED, speed + 24 * dt)
    : Math.min(MAX_SPEED, speed);

  p.vx *= target / speed;
  p.vy *= target / speed;
}

/**
 * Positions are pixels, velocities are pixels per second.
 * Supplying drift angles enables continuous floating.
 * Omitting them gives a deterministic passive collision simulation.
 */
export function stepCircles(
  input: readonly Circle[],
  bounds: Bounds,
  elapsed: number,
  driftAngles: readonly number[] = [],
): Circle[] {
  const dt = Math.max(0, Math.min(MAX_STEP, elapsed));
  const drag = Math.exp(-DAMPING * dt);
  const kick = DRIFT * Math.sqrt(dt);

  const circles = input.map((source, index) => {
    const p = { ...source };

    if (!p.fixed) {
      p.vx *= drag;
      p.vy *= drag;

      const angle = driftAngles[index];

      if (angle !== undefined && dt > 0) {
        p.vx += Math.cos(angle) * kick;
        p.vy += Math.sin(angle) * kick;
        maintainSpeed(p, angle, dt);
      } else {
        const speed = Math.hypot(p.vx, p.vy);

        if (speed > MAX_SPEED) {
          p.vx *= MAX_SPEED / speed;
          p.vy *= MAX_SPEED / speed;
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    constrain(p, bounds);
    return p;
  });

  for (let pass = 0; pass < SOLVER_PASSES; pass++) {
    let largestPenetration = 0;

    for (let i = 0; i < circles.length; i++) {
      for (let j = i + 1; j < circles.length; j++) {
        largestPenetration = Math.max(
          largestPenetration,
          collide(circles[i], circles[j]),
        );
      }
    }

    for (const p of circles) constrain(p, bounds);

    if (largestPenetration < CONTACT_EPSILON) break;
  }

  return circles;
}

/** Find the largest square cells that fit every circle in the field. */
export function fittingDiameter(count: number, bounds: Bounds): number {
  if (!count) return 0;

  let best = 0;

  for (let columns = 1; columns <= count; columns++) {
    const rows = Math.ceil(count / columns);
    const diameter = Math.min(bounds.w / columns, bounds.h / rows);
    best = Math.max(best, diameter);
  }

  return Math.floor(best);
}

/** A stable, loose layout for reduced motion and initial placement. */
export function restingPositions(
  count: number,
  bounds: Bounds,
  radius: number,
): Array<{ x: number; y: number }> {
  if (!count) return [];

  let columns = 1;
  let best = -Infinity;

  for (let candidate = 1; candidate <= count; candidate++) {
    const rows = Math.ceil(count / candidate);
    const cellW = bounds.w / candidate;
    const cellH = bounds.h / rows;
    const clearance = Math.min(cellW, cellH);

    if (clearance > best) {
      best = clearance;
      columns = candidate;
    }
  }

  const rows = Math.ceil(count / columns);
  const cellW = bounds.w / columns;
  const cellH = bounds.h / rows;

  return Array.from({ length: count }, (_, index) => {
    const row = Math.floor(index / columns);
    const col = index % columns;
    const inRow = Math.min(columns, count - row * columns);
    const spareX = Math.max(0, cellW / 2 - radius);
    const spareY = Math.max(0, cellH / 2 - radius);

    return {
      x: (col + 0.5 + (columns - inRow) / 2) * cellW
        + Math.sin(index * 2.4) * spareX * 0.78,
      y: (row + 0.5) * cellH
        + Math.cos(index * 1.7) * spareY * 0.78,
    };
  });
}

/**
 * Start from a separated arrangement and relocate circles throughout
 * the field. No cell or anchor survives into the simulation.
 */
export function scatteredCircles(
  ids: readonly number[],
  bounds: Bounds,
  radius: number,
  random: () => number = Math.random,
): Circle[] {
  const positions = restingPositions(ids.length, bounds, radius);

  const circles = ids.map((id, index) => {
    const angle = random() * Math.PI * 2;
    const speed = 25 + random() * 13;

    return {
      id,
      ...positions[index],
      r: radius,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
    };
  });

  for (let pass = 0; pass < 3; pass++) {
    for (let i = 0; i < circles.length; i++) {
      const current = circles[i];

      for (let attempt = 0; attempt < 36; attempt++) {
        const x = radius + random() * Math.max(0, bounds.w - radius * 2);
        const y = radius + random() * Math.max(0, bounds.h - radius * 2);

        const clear = circles.every((other, index) => {
          if (index === i) return true;

          return Math.hypot(x - other.x, y - other.y)
            >= radius + other.r + 2;
        });

        if (clear) {
          current.x = x;
          current.y = y;
          break;
        }
      }
    }
  }

  return circles;
}

/** Choose the least crowded sampled edge and give the new post inward speed. */
export function enterFromEdge(
  id: number,
  radius: number,
  bounds: Bounds,
  existing: readonly Circle[],
): Circle {
  const left = Math.min(radius, bounds.w / 2);
  const top = Math.min(radius, bounds.h / 2);
  const right = bounds.w - left;
  const bottom = bounds.h - top;

  let best: Circle = {
    id, r: radius, x: left, y: top, vx: 34, vy: 12,
  };

  let bestClearance = -Infinity;

  for (let i = 0; i < 12; i++) {
    const t = (i + 0.5) / 12;
    const x = left + (right - left) * t;
    const y = top + (bottom - top) * t;
    const tangent = i % 2 ? 11 : -11;

    const candidates: Circle[] = [
      { id, r: radius, x: left, y, vx: 35, vy: tangent },
      { id, r: radius, x: right, y, vx: -35, vy: tangent },
      { id, r: radius, x, y: top, vx: tangent, vy: 35 },
      { id, r: radius, x, y: bottom, vx: tangent, vy: -35 },
    ];

    for (const candidate of candidates) {
      let clearance = Infinity;

      for (const other of existing) {
        clearance = Math.min(
          clearance,
          Math.hypot(candidate.x - other.x, candidate.y - other.y)
            - radius - other.r,
        );
      }

      if (clearance > bestClearance) {
        bestClearance = clearance;
        best = candidate;
      }
    }
  }

  return best;
}
