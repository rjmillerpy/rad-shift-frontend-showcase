import * as Phaser from "phaser";
import type { EntityAnchor, MapManifest } from "../data/schema";
import { WAIT_EVENT, type Waiting } from "./favours";
import { TILE_IDS } from "../data/tileset";
import type { TileBounds } from "../data/townTypes";
import {
  CHARACTER_FEET_OFFSET,
  CHARACTER_HEIGHT,
  CHARACTER_WIDTH,
  characterDepth,
} from "../rendering/worldModel";
import { composeResidentSheetToCanvas } from "../character/composeAvatar";
import {
  createAvatarTexture,
  paintAvatarTexture,
} from "../rendering/avatarTexture";
import {
  advanceWalk,
  facingFromDisplacement,
  initialWalkState,
  motionPreference,
  type WalkState,
} from "./avatarWalk";

const ROAMER_ANCHOR_ID = "wanderer";
const DEFAULT_MAX_ROAMERS = 250;
const SPAWN_INTERVAL_MS = 200;
const STREET_SPAWN_BIAS = 0.85;
const PURPOSEFUL_SPAWN_CHANCE = 0.55;
const RETURN_SPAWN_JITTER_TILES = 3;
const PARK_LOITER_CHANCE = 0.15;
const BUILDING_VISITOR_CHANCE = 0.20;
const BUILDING_EXIT_DELAY_MIN_MS = 3000;
const BUILDING_EXIT_DELAY_MAX_MS = 8000;

const STREET_TILE_IDS: ReadonlySet<number> = new Set([
  TILE_IDS.ROAD,
  TILE_IDS.SIDEWALK,
  TILE_IDS.CROSSWALK,
]);

const SPEED_PX_PER_SEC = 28;
const MIN_DIR_HOLD_MS = 3000;
const MAX_DIR_HOLD_MS = 7000;
const MAX_STUCK_BUMPS = 6;
const ROAMER_HALF_SIZE_PX = 8;
const ROAMER_DEPTH = 20;
const CULL_MARGIN = 48;

const ROAMER_COLORS: readonly number[] = [
  0xff77aa,
  0x8bd1ff,
  0xa8e6a1,
  0xffd166,
  0xef476f,
  0xc39bd3,
  0xf49164,
  0xe1e1e1,
];

const DIRECTIONS: ReadonlyArray<{ dx: number; dy: number }> = [
  { dx: 1, dy: 0 },
  { dx: -1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: 0, dy: -1 },
];

type RoamerVisual =
  | Phaser.GameObjects.Rectangle
  | Phaser.GameObjects.Image;

type Roamer = {
  id: string;
  gfx: RoamerVisual;
  x: number;
  y: number;
  dx: number;
  dy: number;
  dirHoldMs: number;
  stuckCount: number;
  purposeful: boolean;
  colorArgb: number;
  targetDoorX?: number;
  targetDoorY?: number;
  walk: WalkState;
  displayedFrame: number;
};

type QueuedSpawn = {
  x: number;
  y: number;
  dx: number;
  dy: number;
  purposeful: boolean;
  colorArgb: number;
  targetDoorX?: number;
  targetDoorY?: number;
};

type DelayedSpawn = {
  spawn: QueuedSpawn;
  fireAtMs: number;
};

type DoorPoint = { x: number; y: number };
type CollisionCheck = (x: number, y: number) => boolean;

export type RoamerOptions = {
  maxRoamers?: number;
  parkBounds?: TileBounds | null;
  layered?: boolean;
};

let visualInstance = 0;

export class RoamingNpcSystem {
  private nextRoamerId = 0;
  private roamers: Roamer[] = [];
  private spawnCooldownMs = 0;
  private returnSpawns: QueuedSpawn[] = [];
  private delayedSpawns: DelayedSpawn[] = [];
  private readonly doors: readonly DoorPoint[];
  private nowMs = 0;
  private readonly maxRoamers: number;
  private readonly mapWidthPx: number;
  private readonly mapHeightPx: number;
  private readonly tileWidth: number;
  private readonly tileHeight: number;
  private readonly ground: readonly (readonly number[])[];
  private readonly mapWidthTiles: number;
  private readonly mapHeightTiles: number;
  private readonly parkBounds: TileBounds | null;
  private readonly layered: boolean;
  private readonly preference = motionPreference();

  /** Reduced motion: residents stand where they are, and none arrive or leave. */
  private still = false;

  private readonly texturePrefix = `amble-roamers-${visualInstance++}`;
  private readonly textures = new Map<number, string>();

  private waiting?: RoamerVisual;
  private readonly wait = (event: Event) => {
    const detail = (event as CustomEvent<Waiting>).detail;
    this.waiting?.destroy();
    this.waiting = undefined;
    if (!detail) return;

    const { walk, replace } = detail;
    const index = this.roamers.findIndex(r => r.id === replace);
    if (index >= 0) this.roamers.splice(index, 1)[0].gfx.destroy();

    // A stationary, non-blocking resident. Never take over a venue's E prompt.
    const { tileX, tileY } = walk.goal.position;
    this.waiting = this.createVisual({
      x: (tileX + .5) * this.tileWidth,
      y: (tileY + .5) * this.tileHeight,
      dx: 0, dy: 1, purposeful: false, colorArgb: walk.color,
    });
  };

  constructor(
    private scene: Phaser.Scene,
    map: MapManifest,
    {
      maxRoamers = DEFAULT_MAX_ROAMERS,
      parkBounds = null,
      layered = false,
    }: RoamerOptions = {},
  ) {
    this.maxRoamers = maxRoamers;
    this.parkBounds = parkBounds;
    this.layered = layered;
    this.tileWidth = map.tileWidth;
    this.tileHeight = map.tileHeight;
    this.mapWidthTiles = map.width;
    this.mapHeightTiles = map.height;
    this.mapWidthPx = map.width * map.tileWidth;
    this.mapHeightPx = map.height * map.tileHeight;
    this.ground = map.layers.ground;

    if (typeof window !== "undefined") {
      window.addEventListener(WAIT_EVENT, this.wait);
    }

    this.doors = map.entities
      .filter((e) => !!e.interiorMapId)
      .map((e) => ({
        x: e.position.tileX * map.tileWidth + map.tileWidth / 2,
        y: e.position.tileY * map.tileHeight + map.tileHeight / 2,
      }));
  }

  private tileIdAt(px: number, py: number): number | null {
    const tx = Math.floor(px / this.tileWidth);
    const ty = Math.floor(py / this.tileHeight);

    if (
      tx < 0 || ty < 0 ||
      tx >= this.mapWidthTiles ||
      ty >= this.mapHeightTiles
    ) return null;

    return this.ground[ty][tx];
  }

  private isStreetAt(px: number, py: number): boolean {
    const id = this.tileIdAt(px, py);
    return id !== null && STREET_TILE_IDS.has(id);
  }

  setStill(still: boolean): void {
    this.still = still;

    if (still) {
      for (const r of this.roamers) {
        r.walk = initialWalkState(r.walk.facing);
        this.presentRoamer(r);
      }
    }
  }

  update(deltaMs: number, isBlocked: CollisionCheck): void {
    if (this.still) {
      // Still placed each frame, so they show and hide as the camera moves.
      for (const r of this.roamers) this.presentRoamer(r);
      return;
    }

    this.nowMs += deltaMs;
    this.moveRoamers(deltaMs, isBlocked);
    this.despawnOffscreen();
    this.despawnAtDoors();
    this.drainDelayedSpawns();
    this.trySpawn(deltaMs, isBlocked);
  }

  count(): number {
    return this.roamers.length;
  }

  isBlockedByRoamer(
    x: number,
    y: number,
    avatarHalfSizePx: number,
  ): boolean {
    const threshold = avatarHalfSizePx + ROAMER_HALF_SIZE_PX;

    for (const r of this.roamers) {
      if (Math.abs(x - r.x) < threshold && Math.abs(y - r.y) < threshold) {
        return true;
      }
    }

    return false;
  }

  getInteractableEntities(): EntityAnchor[] {
    const entities: EntityAnchor[] = [];

    for (const r of this.roamers) {
      const tileX = Math.floor(r.x / this.tileWidth);
      const tileY = Math.floor(r.y / this.tileHeight);

      const resident: EntityAnchor & { color: number } = {
        id: r.id,
        contentId: ROAMER_ANCHOR_ID,
        type: "npc",
        position: { tileX, tileY },
        color: r.colorArgb,
      };
      entities.push(resident);
    }

    return entities;
  }

  private moveRoamers(deltaMs: number, isBlocked: CollisionCheck): void {
    const step = (SPEED_PX_PER_SEC * deltaMs) / 1000;
    const reducedMotion = this.preference?.matches ?? false;

    for (const r of this.roamers) {
      r.dirHoldMs -= deltaMs;

      if (r.targetDoorX !== undefined && r.targetDoorY !== undefined) {
        const steer = pickAxisTowards(
          r.x, r.y, r.targetDoorX, r.targetDoorY, this.tileWidth,
        );

        r.dx = steer.dx;
        r.dy = steer.dy;
      } else if (!r.purposeful && r.dirHoldMs <= 0) {
        if (this.isStreetAt(r.x, r.y)) {
          r.dirHoldMs = randomDirHold();
        } else {
          this.pickNewDirection(r);
        }
      }

      const previousX = r.x;
      const previousY = r.y;
      const nx = r.x + r.dx * step;
      const ny = r.y + r.dy * step;

      if (isBlocked(nx, ny)) {
        r.stuckCount += 1;
        this.pickNewDirection(r, true, isBlocked);
      } else {
        r.x = nx;
        r.y = ny;
        r.stuckCount = 0;
      }

      const dx = r.x - previousX;
      const dy = r.y - previousY;
      const moving = dx !== 0 || dy !== 0;

      r.walk = advanceWalk(
        r.walk,
        facingFromDisplacement(
          r.walk.facing,
          moving ? dx : r.dx,
          moving ? dy : r.dy,
        ),
        moving,
        deltaMs,
        reducedMotion,
      );

      this.presentRoamer(r);
    }
  }

  private presentRoamer(r: Roamer): void {
    if (this.layered) {
      const view = this.scene.cameras.main.worldView;

      const visible =
        view.width <= 0 ||
        view.height <= 0 ||
        (
          r.x >= view.x - CULL_MARGIN &&
          r.y >= view.y - CULL_MARGIN &&
          r.x <= view.x + view.width + CULL_MARGIN &&
          r.y <= view.y + view.height + CULL_MARGIN
        );

      if (r.gfx.visible !== visible) r.gfx.setVisible(visible);
      if (!visible) return;
    }

    r.gfx.x = r.x;
    r.gfx.y = r.y;

    const isImage = r.gfx instanceof Phaser.GameObjects.Image;
    if (r.gfx instanceof Phaser.GameObjects.Image && r.displayedFrame !== r.walk.frame) {
      r.gfx.setFrame(String(r.walk.frame));
      r.displayedFrame = r.walk.frame;
    }

    if (!this.layered) return;

    const feetOffset = isImage
      ? CHARACTER_FEET_OFFSET
      : ROAMER_HALF_SIZE_PX;

    const nextDepth = characterDepth(
      r.y + feetOffset,
      this.mapHeightPx,
    );

    if (nextDepth !== r.gfx.depth) r.gfx.setDepth(nextDepth);
  }

  private pickNewDirection(
    r: Roamer,
    avoidCurrent = false,
    isBlocked?: CollisionCheck,
  ): void {
    const options = [...DIRECTIONS];

    for (let i = options.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [options[i], options[j]] = [options[j], options[i]];
    }

    for (const opt of options) {
      if (avoidCurrent && opt.dx === r.dx && opt.dy === r.dy) continue;

      if (isBlocked) {
        const testX = r.x + opt.dx * this.tileWidth;
        const testY = r.y + opt.dy * this.tileHeight;

        if (isBlocked(testX, testY)) continue;
      }

      r.dx = opt.dx;
      r.dy = opt.dy;
      r.dirHoldMs = randomDirHold();
      return;
    }

    r.dx = 0;
    r.dy = 0;
    r.dirHoldMs = randomDirHold();
  }

  private despawnOffscreen(): void {
    const remaining: Roamer[] = [];

    for (const r of this.roamers) {
      const walkedOff =
        r.x < -this.tileWidth ||
        r.y < -this.tileHeight ||
        r.x > this.mapWidthPx + this.tileWidth ||
        r.y > this.mapHeightPx + this.tileHeight;

      const stuck = r.stuckCount > MAX_STUCK_BUMPS;

      if (walkedOff || stuck) {
        if (r.purposeful && walkedOff) {
          this.queueReturnSpawn(r);
        }

        r.gfx.destroy();
      } else {
        remaining.push(r);
      }
    }

    this.roamers = remaining;
  }

  private despawnAtDoors(): void {
    const remaining: Roamer[] = [];

    for (const r of this.roamers) {
      if (r.targetDoorX === undefined || r.targetDoorY === undefined) {
        remaining.push(r);
        continue;
      }

      const dx = r.x - r.targetDoorX;
      const dy = r.y - r.targetDoorY;
      const arrivalRadius = this.tileWidth;

      if (Math.abs(dx) < arrivalRadius && Math.abs(dy) < arrivalRadius) {
        this.queueExitSpawn(r);
        r.gfx.destroy();
      } else {
        remaining.push(r);
      }
    }

    this.roamers = remaining;
  }

  private queueExitSpawn(entered: Roamer): void {
    const delayMs =
      BUILDING_EXIT_DELAY_MIN_MS +
      Math.random() *
        (BUILDING_EXIT_DELAY_MAX_MS - BUILDING_EXIT_DELAY_MIN_MS);

    this.delayedSpawns.push({
      spawn: {
        x: entered.targetDoorX ?? entered.x,
        y: entered.targetDoorY ?? entered.y,
        dx: 0,
        dy: 0,
        purposeful: false,
        colorArgb: entered.colorArgb,
      },
      fireAtMs: this.nowMs + delayMs,
    });
  }

  private drainDelayedSpawns(): void {
    if (this.delayedSpawns.length === 0) return;

    const kept: DelayedSpawn[] = [];

    for (const d of this.delayedSpawns) {
      if (d.fireAtMs <= this.nowMs) {
        this.returnSpawns.push(d.spawn);
      } else {
        kept.push(d);
      }
    }

    this.delayedSpawns = kept;
  }

  private queueReturnSpawn(exited: Roamer): void {
    const insideOffset = this.tileWidth * 1.5;
    const jitterPx =
      (Math.random() - 0.5) *
      this.tileWidth *
      RETURN_SPAWN_JITTER_TILES *
      2;

    let x = exited.x;
    let y = exited.y;

    if (exited.dx > 0) {
      x = this.mapWidthPx - insideOffset;
      y = clampY(exited.y + jitterPx, this.mapHeightPx);
    } else if (exited.dx < 0) {
      x = insideOffset;
      y = clampY(exited.y + jitterPx, this.mapHeightPx);
    } else if (exited.dy > 0) {
      y = this.mapHeightPx - insideOffset;
      x = clampX(exited.x + jitterPx, this.mapWidthPx);
    } else {
      y = insideOffset;
      x = clampX(exited.x + jitterPx, this.mapWidthPx);
    }

    this.returnSpawns.push({
      x,
      y,
      dx: -exited.dx,
      dy: -exited.dy,
      purposeful: true,
      colorArgb: exited.colorArgb,
    });
  }

  private trySpawn(deltaMs: number, isBlocked: CollisionCheck): void {
    this.spawnCooldownMs -= deltaMs;

    if (this.spawnCooldownMs > 0) return;

    this.spawnCooldownMs = SPAWN_INTERVAL_MS;

    if (this.roamers.length >= this.maxRoamers) return;

    let queued = this.returnSpawns.shift();

    while (queued && isBlocked(queued.x, queued.y)) {
      queued = this.returnSpawns.shift();
    }

    if (queued) {
      if (queued.dx === 0 && queued.dy === 0) {
        const walkable = this.pickWalkableDirection(
          queued.x,
          queued.y,
          isBlocked,
        );

        queued = {
          ...queued,
          dx: walkable.dx,
          dy: walkable.dy,
          purposeful: true,
        };
      }

      this.spawn(queued);
      return;
    }

    const roll = Math.random();

    if (roll < BUILDING_VISITOR_CHANCE) {
      const visitor = this.pickBuildingVisitorSpawn(isBlocked);

      if (visitor) {
        this.spawn(visitor);
        return;
      }
    } else if (roll < BUILDING_VISITOR_CHANCE + PARK_LOITER_CHANCE) {
      const park = this.pickParkSpawn(isBlocked);

      if (park) {
        this.spawn(park);
        return;
      }
    }

    const spawn = this.pickEdgeSpawn(isBlocked);

    if (!spawn) return;

    const purposeful = Math.random() < PURPOSEFUL_SPAWN_CHANCE;
    const color = ROAMER_COLORS[
      Math.floor(Math.random() * ROAMER_COLORS.length)
    ];

    this.spawn({
      x: spawn.x,
      y: spawn.y,
      dx: spawn.dx,
      dy: spawn.dy,
      purposeful,
      colorArgb: color,
    });
  }

  private pickParkSpawn(isBlocked: CollisionCheck): QueuedSpawn | null {
    const park = this.parkBounds;

    if (!park) return null;

    for (let attempt = 0; attempt < 20; attempt += 1) {
      const tx = park.minCol +
        Math.floor(Math.random() * (park.maxCol - park.minCol + 1));

      const ty = park.minRow +
        Math.floor(Math.random() * (park.maxRow - park.minRow + 1));

      const x = tx * this.tileWidth + this.tileWidth / 2;
      const y = ty * this.tileHeight + this.tileHeight / 2;

      if (isBlocked(x, y)) continue;

      const direction = DIRECTIONS[
        Math.floor(Math.random() * DIRECTIONS.length)
      ];

      return {
        x,
        y,
        dx: direction.dx,
        dy: direction.dy,
        purposeful: false,
        colorArgb: ROAMER_COLORS[
          Math.floor(Math.random() * ROAMER_COLORS.length)
        ],
      };
    }

    return null;
  }

  private pickBuildingVisitorSpawn(
    isBlocked: CollisionCheck,
  ): QueuedSpawn | null {
    if (this.doors.length === 0) return null;

    const door = this.doors[Math.floor(Math.random() * this.doors.length)];

    for (let attempt = 0; attempt < 12; attempt += 1) {
      const offset = (3 + Math.floor(Math.random() * 3)) * this.tileWidth;
      const dir = DIRECTIONS[Math.floor(Math.random() * DIRECTIONS.length)];

      const x = door.x - dir.dx * offset;
      const y = door.y - dir.dy * offset;

      if (
        x < this.tileWidth ||
        x > this.mapWidthPx - this.tileWidth ||
        y < this.tileHeight ||
        y > this.mapHeightPx - this.tileHeight
      ) continue;

      if (isBlocked(x, y)) continue;

      return {
        x,
        y,
        dx: dir.dx,
        dy: dir.dy,
        purposeful: true,
        colorArgb: ROAMER_COLORS[
          Math.floor(Math.random() * ROAMER_COLORS.length)
        ],
        targetDoorX: door.x,
        targetDoorY: door.y,
      };
    }

    return null;
  }

  private pickWalkableDirection(
    x: number,
    y: number,
    isBlocked: CollisionCheck,
  ): { dx: number; dy: number } {
    const shuffled = [...DIRECTIONS];

    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    for (const d of shuffled) {
      if (!isBlocked(
        x + d.dx * this.tileWidth,
        y + d.dy * this.tileHeight,
      )) return d;
    }

    return { dx: 0, dy: 1 };
  }

  private createVisual(spec: QueuedSpawn): RoamerVisual {
    let key = this.textures.get(spec.colorArgb);

    if (
      !key &&
      typeof this.scene.textures?.createCanvas === "function" &&
      typeof this.scene.add.image === "function"
    ) {
      const nextKey = `${this.texturePrefix}-${spec.colorArgb}`;

      try {
        const texture = createAvatarTexture(this.scene, nextKey);

        if (texture) {
          paintAvatarTexture(texture, (canvas) => {
            composeResidentSheetToCanvas(canvas, spec.colorArgb);
          });

          key = nextKey;
          this.textures.set(spec.colorArgb, key);
        }
      } catch {
        if (this.scene.textures.exists(nextKey)) {
          this.scene.textures.remove(nextKey);
        }
      }
    }

    if (key) {
      const facing = facingFromDisplacement("south", spec.dx, spec.dy);
      const frame = initialWalkState(facing).frame;

      return this.scene.add.image(spec.x, spec.y, key, String(frame))
        .setDisplaySize(CHARACTER_WIDTH, CHARACTER_HEIGHT)
        .setDepth(this.layered
          ? characterDepth(
              spec.y + CHARACTER_FEET_OFFSET,
              this.mapHeightPx,
            )
          : ROAMER_DEPTH,
        );
    }

    // Retain the rectangle fallback for unavailable canvas renderers.
    const gfx = this.scene.add.rectangle(
      spec.x,
      spec.y,
      ROAMER_HALF_SIZE_PX * 2,
      ROAMER_HALF_SIZE_PX * 2,
      spec.colorArgb,
    );

    gfx.setDepth(this.layered
      ? characterDepth(spec.y + ROAMER_HALF_SIZE_PX, this.mapHeightPx)
      : ROAMER_DEPTH,
    );

    return gfx;
  }

  private spawn(spec: QueuedSpawn): void {
    const gfx = this.createVisual(spec);
    const walk = initialWalkState(
      facingFromDisplacement("south", spec.dx, spec.dy),
    );

    const roamer: Roamer = {
      id: `roamer-${this.nextRoamerId++}`,
      gfx,
      x: spec.x,
      y: spec.y,
      dx: spec.dx,
      dy: spec.dy,
      dirHoldMs: randomDirHold(),
      stuckCount: 0,
      purposeful: spec.purposeful,
      colorArgb: spec.colorArgb,
      targetDoorX: spec.targetDoorX,
      targetDoorY: spec.targetDoorY,
      walk,
      displayedFrame: walk.frame,
    };

    this.roamers.push(roamer);

    if (this.layered) this.presentRoamer(roamer);
  }

  private pickEdgeSpawn(
    isBlocked: CollisionCheck,
  ): { x: number; y: number; dx: number; dy: number } | null {
    const wantStreet = Math.random() < STREET_SPAWN_BIAS;

    let fallback: {
      x: number;
      y: number;
      dx: number;
      dy: number;
    } | null = null;

    for (let attempt = 0; attempt < 40; attempt += 1) {
      const edge = Math.floor(Math.random() * 4);

      let x = 0;
      let y = 0;
      let dx = 0;
      let dy = 0;

      const insideOffset = this.tileWidth * 1.5;

      if (edge === 0) {
        x = Math.random() * this.mapWidthPx;
        y = insideOffset;
        dx = 0;
        dy = 1;
      } else if (edge === 1) {
        x = Math.random() * this.mapWidthPx;
        y = this.mapHeightPx - insideOffset;
        dx = 0;
        dy = -1;
      } else if (edge === 2) {
        x = insideOffset;
        y = Math.random() * this.mapHeightPx;
        dx = 1;
        dy = 0;
      } else {
        x = this.mapWidthPx - insideOffset;
        y = Math.random() * this.mapHeightPx;
        dx = -1;
        dy = 0;
      }

      if (isBlocked(x, y)) continue;

      if (fallback === null) fallback = { x, y, dx, dy };

      if (!wantStreet || this.isStreetAt(x, y)) {
        return { x, y, dx, dy };
      }
    }

    return fallback;
  }

  destroyAll(): void {
    if (typeof window !== "undefined") {
      window.removeEventListener(WAIT_EVENT, this.wait);
    }
    this.waiting?.destroy();
    this.waiting = undefined;

    for (const r of this.roamers) r.gfx.destroy();

    this.roamers = [];

    for (const key of this.textures.values()) {
      if (this.scene.textures.exists(key)) {
        this.scene.textures.remove(key);
      }
    }

    this.textures.clear();
  }
}

function randomDirHold(): number {
  return MIN_DIR_HOLD_MS +
    Math.random() * (MAX_DIR_HOLD_MS - MIN_DIR_HOLD_MS);
}

function clampX(x: number, mapWidthPx: number): number {
  return Math.max(4, Math.min(mapWidthPx - 4, x));
}

function clampY(y: number, mapHeightPx: number): number {
  return Math.max(4, Math.min(mapHeightPx - 4, y));
}

function pickAxisTowards(
  x: number,
  y: number,
  targetX: number,
  targetY: number,
  tileWidth: number,
): { dx: number; dy: number } {
  const dx = targetX - x;
  const dy = targetY - y;
  const snap = tileWidth * 0.4;
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);

  if (absX < snap && absY < snap) return { dx: 0, dy: 0 };
  if (absX >= absY) return { dx: dx > 0 ? 1 : -1, dy: 0 };

  return { dx: 0, dy: dy > 0 ? 1 : -1 };
}
