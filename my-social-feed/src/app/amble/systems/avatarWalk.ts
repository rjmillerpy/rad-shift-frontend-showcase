import {
  AVATAR_DIRECTIONS,
  FRAMES_PER_DIRECTION,
  type AvatarFacing,
} from "../character/constants";

export const WALK_FRAME_MS = 125;

// Two opposing strides separated by a passing pose.
const WALK_POSES = [1, 2, 3, 2] as const;
const CYCLE_MS = WALK_FRAME_MS * WALK_POSES.length;

export type WalkState = {
  facing: AvatarFacing;
  elapsedMs: number;
  frame: number;
};

export function idleFrame(facing: AvatarFacing): number {
  return AVATAR_DIRECTIONS.indexOf(facing) * FRAMES_PER_DIRECTION;
}

export function initialWalkState(
  facing: AvatarFacing = "south",
): WalkState {
  return { facing, elapsedMs: 0, frame: idleFrame(facing) };
}

export function isAvatarFacing(value: unknown): value is AvatarFacing {
  return value === "north" || value === "south" ||
    value === "east" || value === "west";
}

export function facingFromDisplacement(
  previous: AvatarFacing,
  dx: number,
  dy: number,
): AvatarFacing {
  if (dx === 0 && dy === 0) return previous;

  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx > 0 ? "east" : "west";
  }

  return dy > 0 ? "south" : "north";
}

/**
 * Advance an individual actor's clock. Input and collision decisions stay
 * with the scene. The caller supplies actual movement, including sliding.
 */
export function advanceWalk(
  state: WalkState,
  facing: AvatarFacing,
  moving: boolean,
  deltaMs: number,
  reducedMotion: boolean,
): WalkState {
  const base = idleFrame(facing);

  if (!moving || reducedMotion) {
    if (
      state.facing === facing &&
      state.frame === base &&
      state.elapsedMs === 0
    ) return state;

    return initialWalkState(facing);
  }

  const delta = Number.isFinite(deltaMs) ? Math.max(0, deltaMs) : 0;
  const elapsedMs = (state.elapsedMs + delta) % CYCLE_MS;
  const pose = WALK_POSES[Math.floor(elapsedMs / WALK_FRAME_MS)];

  return { facing, elapsedMs, frame: base + pose };
}

export function motionPreference(): MediaQueryList | null {
  return typeof window !== "undefined" &&
    typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : null;
}
