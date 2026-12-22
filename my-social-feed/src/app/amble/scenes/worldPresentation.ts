import { CHARACTER_HEIGHT, CHARACTER_WIDTH } from "../rendering/worldModel";
import { blockAt, paintCut, streetCut } from "../rendering/streetEdges";
import * as Phaser from "phaser";
import {
  composeAvatarSheetToCanvas,
  composeAvatarToCanvas,
} from "../character/composeAvatar";
import {
  DEFAULT_HALF,
  PREVIEW_HEIGHT_PX,
  PREVIEW_WIDTH_PX,
  type AvatarFacing,
} from "../character/constants";
import {
  createAvatarTexture,
  paintAvatarTexture,
  supportsAvatarFrames,
} from "../rendering/avatarTexture";
import {
  advanceWalk,
  facingFromDisplacement,
  initialWalkState,
  isAvatarFacing,
  motionPreference,
} from "../systems/avatarWalk";
import { INTERACT_HINT_EVENT } from "../data/constants";
import type { Avatar, EntityAnchor, TilePosition } from "../data/schema";
import { AvatarSchema } from "../data/schema";
import { TILE_COLORS, TILE_IDS, type TileId } from "../data/tileset";
import { TOWN } from "../data/town";
import {
  AVATAR_EVENT,
  DESTINATION_EVENT,
  DIRECTORY,
  LOCATION_EVENT,
  buildingName,
  nextWaypoint,
  routeStep,
  sameTile,
  tileCenter,
  type DirectoryEntry,
  type PlayerLocation,
  type WalkableMap,
} from "../systems/places";
import { venueFor } from "../systems/venues";
import { listenUntilShutdown } from "./sceneControls";

const PLAYER_TEXTURE = "amble-player";
const DEFAULT_AVATAR: Avatar = { left: DEFAULT_HALF, right: DEFAULT_HALF };

function storedAvatar(scene: Phaser.Scene): Avatar {
  const raw = scene.game.canvas.parentElement?.dataset.avatar;
  if (!raw) return DEFAULT_AVATAR;
  try {
    const parsed = AvatarSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : DEFAULT_AVATAR;
  } catch {
    return DEFAULT_AVATAR;
  }
}

const paintedAvatars = new WeakMap<Phaser.Textures.CanvasTexture, string>();

function sceneFacing(
  scene: Phaser.Scene,
  fallback: AvatarFacing,
): AvatarFacing {
  // Both scenes maintain a TypeScript facing property in their update loop.
  const facing: unknown = Reflect.get(scene, "facing");
  return isAvatarFacing(facing) ? facing : fallback;
}

export function createPlayer(
  scene: Phaser.Scene,
  x: number,
  y: number,
): Phaser.GameObjects.Image {
  const texture = scene.textures.exists(PLAYER_TEXTURE)
    ? scene.textures.get(PLAYER_TEXTURE) as Phaser.Textures.CanvasTexture
    : createAvatarTexture(scene, PLAYER_TEXTURE);

  if (!texture) throw new Error("Unable to create the avatar texture");

  const animated = supportsAvatarFrames(texture);

  const paint = (avatar: Avatar) => {
    const signature = `${animated ? "sheet" : "still"}:${JSON.stringify(avatar)}`;
    if (paintedAvatars.get(texture) === signature) return;

    if (!animated) {
      // A texture without named frames must contain just one avatar.
      // Keep Phaser's source dimensions in sync when resizing is available.
      const canvas = texture.getSourceImage() as HTMLCanvasElement;

      if (
        canvas.width !== PREVIEW_WIDTH_PX ||
        canvas.height !== PREVIEW_HEIGHT_PX
      ) {
        if (typeof texture.setSize === "function") {
          texture.setSize(PREVIEW_WIDTH_PX, PREVIEW_HEIGHT_PX);
        } else {
          canvas.width = PREVIEW_WIDTH_PX;
          canvas.height = PREVIEW_HEIGHT_PX;
        }
      }
    }

    paintAvatarTexture(texture, (canvas) => {
      if (animated) {
        composeAvatarSheetToCanvas(canvas, avatar);
      } else {
        composeAvatarToCanvas(canvas, avatar);
      }
    });

    paintedAvatars.set(texture, signature);
  };

  paint(storedAvatar(scene));

  const listenForAvatarChanges = () => {
    listenUntilShutdown(scene, {
      [AVATAR_EVENT]: (event) => {
        const parsed = AvatarSchema.safeParse(
          (event as CustomEvent<{ avatar: Avatar }>).detail?.avatar,
        );
        if (parsed.success) paint(parsed.data);
      },
    });
  };

  if (!animated) {
    const player = scene.add.image(x, y, PLAYER_TEXTURE)
      .setDisplaySize(CHARACTER_WIDTH, CHARACTER_HEIGHT)
      .setDepth(23);

    listenForAvatarChanges();
    return player;
  }

  let walk = initialWalkState(sceneFacing(scene, "south"));
  const preference = motionPreference();

  const player = scene.add.image(x, y, PLAYER_TEXTURE, String(walk.frame))
    .setDisplaySize(CHARACTER_WIDTH, CHARACTER_HEIGHT)
    .setDepth(23);

  let previousX = x;
  let previousY = y;

  // Observe the completed scene update so collisions, dash and input
  // ownership all use the same animation path.
  const updateWalk = (_time: number, deltaMs: number) => {
    const dx = player.x - previousX;
    const dy = player.y - previousY;
    previousX = player.x;
    previousY = player.y;

    const facing = sceneFacing(
      scene,
      facingFromDisplacement(walk.facing, dx, dy),
    );

    const next = advanceWalk(
      walk,
      facing,
      dx !== 0 || dy !== 0,
      deltaMs,
      preference?.matches ?? false,
    );

    if (next.frame !== walk.frame) {
      player.setFrame(String(next.frame));
    }

    walk = next;
  };

  const detachWalk = () => {
    scene.events.off(Phaser.Scenes.Events.POST_UPDATE, updateWalk);
    scene.events.off(Phaser.Scenes.Events.SHUTDOWN, detachWalk);
    scene.events.off(Phaser.Scenes.Events.DESTROY, detachWalk);
    player.off(Phaser.GameObjects.Events.DESTROY, detachWalk);
  };

  scene.events.on(Phaser.Scenes.Events.POST_UPDATE, updateWalk);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, detachWalk);
  scene.events.once(Phaser.Scenes.Events.DESTROY, detachWalk);
  player.once(Phaser.GameObjects.Events.DESTROY, detachWalk);

  listenForAvatarChanges();

  return player;
}

function plaque(
  scene: Phaser.Scene,
  x: number,
  y: number,
  text: string,
  accent = false,
): Phaser.GameObjects.Text {
  return scene.add.text(x, y, text, {
    fontFamily: "system-ui, sans-serif",
    fontSize: "10px",
    fontStyle: "bold",
    color: accent ? "#fff9db" : "#f9f6e9",
    backgroundColor: accent ? "#12684e" : "#293b38",
    padding: { x: 4, y: 2 },
    resolution: 2,
    align: "center",
  }).setOrigin(0.5, 1).setDepth(18);
}

// Keep the entire plaque inside a solid row, including its padding.
// Multiple entrances on the same roof can share a building name.
function buildingPlaque(
  scene: Phaser.Scene,
  map: WalkableMap,
  anchor: EntityAnchor,
  seen: Set<string>,
): void {
  const { tileX, tileY } = anchor.position;
  const { tileWidth: w, tileHeight: h } = map;
  const tile = map.layers.ground[tileY][tileX];
  const solid = (x: number, y: number) =>
    map.layers.ground[y]?.[x] === tile && map.layers.collision[y]?.[x] === 1;
  const name = buildingName(anchor);
  if (!solid(tileX, tileY)) {
    const center = tileCenter(map, anchor.position);
    plaque(scene, center.x, center.y - 17, name);
    return;
  }

  let top = tileY;
  while (solid(tileX, top - 1)) top -= 1;
  let left = tileX;
  let right = tileX;
  while (solid(left - 1, top)) left -= 1;
  while (solid(right + 1, top)) right += 1;
  const key = [left, right, top, name].join("/");
  if (seen.has(key)) return;
  seen.add(key);

  // Leave the door clear even on a one-row shop.
  if (top === tileY && !solid(tileX, top + 1)) {
    if (tileX - left > right - tileX) right = tileX - 1;
    else if (right > tileX) left = tileX + 1;
  }
  const x = (left + right + 1) * w / 2;
  const label = plaque(scene, x, top * h + Math.floor(h * 0.7), name);
  const available = (right - left + 1) * w - 4;
  if (label.width > available || label.height > h * 0.65) {
    label.setScale(Math.min(1, available / label.width, h * 0.65 / label.height));
  }
}

export function drawGround(scene: Phaser.Scene, map: WalkableMap): void {
  const { tileWidth: w, tileHeight: h } = map;
  const ground = scene.add.graphics();
  const details = scene.add.graphics().setDepth(1);
  const tracks = scene.add.graphics().setDepth(25);
  const train = scene.add.graphics().setDepth(27);
  const outdoors = !("exitTile" in map);

  for (let row = 0; row < map.height; row += 1) {
    for (let col = 0; col < map.width; col += 1) {
      const tile = map.layers.ground[row][col] as TileId;
      const color = Phaser.Display.Color.HexStringToColor(TILE_COLORS[tile]).color;
      const x = col * w;
      const y = row * h;

      if (outdoors && tile === TILE_IDS.TRAIN_TRACK) {
        ground.fillStyle(0xa7b68a).fillRect(x, y, w, h);
        tracks.fillStyle(color, 0.55).fillRect(x, y, w, h);
        if ((col + row) % 2 === 1) {
          for (const offset of [-5, 5]) {
            tracks.lineStyle(2, 0x302923, 0.8)
              .lineBetween(x + offset, y - offset, x + w + offset, y + h - offset);
          }
          for (const offset of [5, 16, 27]) {
            tracks.lineStyle(1, 0x583d28, 0.9)
              .lineBetween(x + offset - 7, y + offset + 7, x + offset + 7, y + offset - 7);
          }
        }
        continue;
      }

      if (outdoors && (tile === TILE_IDS.TRAIN || tile === TILE_IDS.TRAIN_BLUE)) {
        ground.fillStyle(0x817a6b).fillRect(x, y, w, h);
        train.fillStyle(color).fillRect(x, y, w, h);
        continue;
      }

      ground.fillStyle(color).fillRect(x, y, w, h);

      if (tile === TILE_IDS.GRASS) {
        const variation = (col * 17 + row * 31) % 11;
        if (variation < 4) {
          details.fillStyle(0x488554, 0.35)
            .fillRect(x + 5 + variation * 4, y + 9, 2, 3)
            .fillRect(x + 8 + variation * 4, y + 7, 2, 4);
        }
      } else if (tile === TILE_IDS.SIDEWALK) {
        details.lineStyle(0.6, 0x827d72, 0.23).strokeRect(x, y, w, h);
      } else if (tile === TILE_IDS.BUILDING_COMMERCIAL) {
        details.lineStyle(0.7, 0x592f23, 0.45);
        for (let i = 0; i < 4; i += 1) {
          const top = y + i * h / 4;
          const joint = x + (i % 2 === 0 ? 8 : 24);
          details.lineBetween(x, top, x + w, top);
          details.lineBetween(joint, top, joint, top + h / 4);
        }
      } else if (tile === TILE_IDS.BUILDING_RESIDENTIAL) {
        details.lineStyle(0.8, 0x4d382c, 0.4);
        for (let i = 0; i < 4; i += 1) {
          details.lineBetween(x, y + i * h / 4, x + w, y + i * h / 4);
        }
      } else if (tile === TILE_IDS.BUILDING_MUNICIPAL) {
        details.lineStyle(0.7, 0x645844, 0.35)
          .strokeRect(x, y, w, h / 2)
          .strokeRect(x, y + h / 2, w, h / 2);
      } else if (tile === TILE_IDS.WATER) {
        details.lineStyle(1, 0xbce9ed, 0.65)
          .lineBetween(x + 4, y + 10, x + 15, y + 10)
          .lineBetween(x + 18, y + 23, x + 27, y + 23);
      }

      if (outdoors && (tile === TILE_IDS.ROAD || tile === TILE_IDS.SIDEWALK)) {
        const cut = streetCut(map.layers.ground, col, row);
        if (cut) {
          const outside = Phaser.Display.Color.HexStringToColor(TILE_COLORS[cut.outside]).color;
          paintCut(cut, w, (start, line, width, edge) => {
            if (width) details.fillStyle(outside).fillRect(x + start, y + line, width, 1);
            details.fillStyle(tile === TILE_IDS.ROAD ? 0x555d6c : 0xb6ae9c)
              .fillRect(x + edge, y + line, 1, 1);
          });
        }
      }

      if (outdoors && "buildingBlocks" in map) {
        const block = blockAt(map.buildingBlocks, col, row);
        if (block) {
          const [west, north, east, south] = block;
          const roofHeight = row < south ? h : north === south ? 7 : 0;
          if (roofHeight > 0) {
            details.fillStyle(0x506d79).fillRect(x, y, w, roofHeight);
            for (let offset = 0; offset < roofHeight; offset += 8) {
              details.fillStyle(0x374955).fillRect(x, y + offset, w, 1);
              details.fillStyle(0x77949a).fillRect(x, y + offset + 1, w, 1);
            }
          }
          details.fillStyle(0x262b3a);
          if (row === north) details.fillRect(x, y, w, 1);
          if (row === south) details.fillRect(x, y + h - 1, w, 1);
          if (col === west) details.fillRect(x, y, 1, h);
          if (col === east) details.fillRect(x + w - 1, y, 1, h);
        }
      }
    }
  }

  if (map.id === TOWN.map.id && TOWN.fountain) drawFountain(scene, map, TOWN.fountain);
}

function drawFountain(scene: Phaser.Scene, map: WalkableMap, center: TilePosition): void {
  const { x, y } = tileCenter(map, center);
  const g = scene.add.graphics().setDepth(3);

  g.lineStyle(4, 0xdcd5b9).strokeRoundedRect(x - 46, y - 46, 92, 92, 13);
  g.lineStyle(1, 0x716c60).strokeRoundedRect(x - 48, y - 48, 96, 96, 14);
  g.fillStyle(0x346d9c).fillEllipse(x, y + 8, 46, 20);
  g.fillStyle(0xdad4ba).fillEllipse(x, y + 4, 40, 17);
  g.fillStyle(0x549ecb).fillEllipse(x, y + 2, 34, 12);
  g.fillStyle(0xdad4ba).fillRect(x - 4, y - 17, 8, 20);
  g.fillStyle(0xe9e3cd).fillEllipse(x, y - 15, 23, 8);
  g.fillStyle(0xbcecf6).fillCircle(x, y - 23, 4);

  for (const offset of [-13, 13]) {
    g.lineStyle(1.5, 0xbcecf6).lineBetween(x, y - 17, x + offset, y);
  }
}

export function drawAnchors(scene: Phaser.Scene, map: WalkableMap): void {
  const g = scene.add.graphics().setDepth(8);
  const buildingLabels = new Set<string>();

  for (const anchor of map.entities) {
    const { x, y } = tileCenter(map, anchor.position);
    const venue = venueFor(anchor.id);

    if (anchor.interiorMapId) {
      g.fillStyle(0x34261d).fillRoundedRect(x - 11, y - 14, 22, 29, 2);
      g.fillStyle(0x785037).fillRect(x - 9, y - 12, 18, 25);
      g.fillStyle(0xffdb80).fillRect(x - 6, y - 9, 12, 11);
      g.fillStyle(0x674027).fillRect(x - 0.5, y - 9, 1, 11);
      g.fillStyle(0xf2ca73).fillCircle(x + 6, y + 7, 1.5);
      g.fillStyle(0xd8c9a2).fillRect(x - 12, y + 13, 24, 2);
      if ("exitTile" in map) {
        plaque(scene, x, y - 17, buildingName(anchor));
      } else {
        buildingPlaque(scene, map, anchor, buildingLabels);
      }
      continue;
    }

    if (anchor.type === "npc") {
      drawResident(g, x, y, anchor);
    } else if (anchor.type === "sign") {
      g.fillStyle(0x583921).fillRect(x - 2, y - 3, 4, 15);
      g.fillStyle(0x65402a).fillRect(x - 11, y - 11, 22, 15);
      g.fillStyle(0xf5e5b9).fillRect(x - 9, y - 9, 18, 11);
      g.fillStyle(0x89673e).fillRect(x - 6, y - 6, 12, 1)
        .fillRect(x - 6, y - 3, 8, 1);
    } else {
      g.fillStyle(0x4b4058).fillRoundedRect(x - 8, y - 7, 16, 15, 3);
      g.fillStyle(venue ? 0x66c8a4 : 0xbda0dc)
        .fillRoundedRect(x - 6, y - 6, 12, 10, 2);
      g.fillStyle(0xfff3cb).fillRect(x - 3, y - 4, 6, 2);
    }

    if (venue) {
      plaque(scene, x, y - 12, venue.mode.name, true);
    }
  }

  if ("exitTile" in map) {
    const stairs = map.staircases ?? [];
    if (!stairs.some((stair) => sameTile(stair, map.exitTile))) {
      const { x, y } = tileCenter(map, map.exitTile);
      g.fillStyle(0x145d48).fillRoundedRect(x - 14, y - 13, 28, 26, 3);
      plaque(scene, x, y - 13, "exit", true);
    }

    for (const stair of stairs) {
      const { x, y } = tileCenter(map, stair);
      g.fillStyle(0x34454c).fillRect(x - 13, y - 13, 26, 26);
      g.fillStyle(0xe0d5b5);
      for (let step = 0; step < 4; step += 1) {
        g.fillRect(x - 10 + step * 2, y + 6 - step * 5, 20 - step * 2, 3);
      }
      scene.add.text(x, y - 14, stair.label?.startsWith("Up") ? "↑" : "↓", {
        fontSize: "13px",
        fontStyle: "bold",
        color: "#ffffff",
        backgroundColor: "#235b52",
        resolution: 2,
      }).setOrigin(0.5, 1).setDepth(17);
    }
  }
}

function drawResident(
  g: Phaser.GameObjects.Graphics,
  x: number,
  y: number,
  anchor: EntityAnchor,
): void {
  const colors = [0xcf704f, 0x8863a4, 0x267a71, 0xb67631];
  const tone = colors[anchor.id.length % colors.length];

  g.fillStyle(0x27323a, 0.25).fillEllipse(x, y + 12, 20, 6);
  g.fillStyle(0x303140).fillRect(x - 6, y + 5, 5, 7)
    .fillRect(x + 1, y + 5, 5, 7);
  g.fillStyle(0x35303a).fillRoundedRect(x - 8, y - 3, 16, 11, 2);
  g.fillStyle(tone).fillRect(x - 7, y - 2, 14, 9);
  g.fillStyle(0x4b3229).fillRoundedRect(x - 7, y - 14, 14, 13, 3);
  g.fillStyle(0xe8b58c).fillRect(x - 5, y - 10, 10, 8);
  g.fillStyle(0x342c30).fillRect(x - 3, y - 8, 2, 2)
    .fillRect(x + 2, y - 8, 2, 2);

  if (anchor.id === "reader-at-fountain") {
    g.fillStyle(0xfff3ce).fillRect(x - 7, y, 14, 6);
    g.fillStyle(0x6d5948).fillRect(x, y, 1, 6);
  }
}

export class WorldPresentation {
  private readonly selection: Phaser.GameObjects.Graphics;
  private readonly guidance: Phaser.GameObjects.Graphics;
  private readonly arrow: Phaser.GameObjects.Text;
  private destination: DirectoryEntry | null = null;
  private previousLocation = "";
  private previousHint = "";
  private routeKey = "";

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly map: WalkableMap,
  ) {
    this.selection = scene.add.graphics().setDepth(33);
    this.guidance = scene.add.graphics().setDepth(31);
    this.arrow = scene.add.text(0, 0, "", {
      fontFamily: "system-ui, sans-serif",
      fontSize: "15px",
      fontStyle: "bold",
      color: "#ffffff",
      backgroundColor: "#105b46",
      padding: { x: 4, y: 1 },
      resolution: 2,
    }).setDepth(34).setOrigin(0.5).setVisible(false);

    const selected = scene.game.canvas.parentElement?.dataset.destination;
    this.destination = DIRECTORY.find((d) => d.venue.entityId === selected) ?? null;

    listenUntilShutdown(scene, {
      [DESTINATION_EVENT]: (event) => {
        const id = (event as CustomEvent<{ entityId: string | null }>).detail?.entityId;
        this.destination = DIRECTORY.find((d) => d.venue.entityId === id) ?? null;
        this.routeKey = "";
      },
    });

    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      window.dispatchEvent(new CustomEvent(INTERACT_HINT_EVENT, {
        detail: { entityId: null, label: null },
      }));
    });
  }

  update(
    location: PlayerLocation,
    target: { id: string; position: TilePosition; label: string } | null,
  ): void {
    const { tileX, tileY } = location.position;
    const locationKey = `${location.mapId}:${tileX}:${tileY}`;

    if (locationKey !== this.previousLocation) {
      this.previousLocation = locationKey;
      window.dispatchEvent(new CustomEvent(LOCATION_EVENT, {
        detail: location,
      }));
    }

    const hintKey = target
      ? `${target.id}:${target.position.tileX}:${target.position.tileY}:${target.label}`
      : "none";

    if (hintKey !== this.previousHint) {
      this.previousHint = hintKey;
      this.selection.clear();

      if (target) {
        const { x, y } = tileCenter(this.map, target.position);
        this.selection.lineStyle(3, 0x25382f)
          .strokeRoundedRect(x - 15, y - 15, 30, 30, 4);
        this.selection.lineStyle(1.5, 0xffe177)
          .strokeRoundedRect(x - 15, y - 15, 30, 30, 4);
      }

      window.dispatchEvent(new CustomEvent(INTERACT_HINT_EVENT, {
        detail: {
          entityId: target?.id ?? null,
          label: target?.label ?? null,
        },
      }));
    }

    const routeKey = `${locationKey}:${this.destination?.venue.entityId ?? ""}`;
    if (routeKey === this.routeKey) return;
    this.routeKey = routeKey;
    this.drawRoute(location);
  }

  private drawRoute(location: PlayerLocation): void {
    this.guidance.clear();
    this.arrow.setVisible(false);
    if (!this.destination) return;

    const waypoint = nextWaypoint(location, this.destination);
    if (!waypoint) return;

    const goal = tileCenter(this.map, waypoint.position);
    this.guidance.lineStyle(3, 0x0e5a44)
      .strokeRoundedRect(goal.x - 19, goal.y - 19, 38, 38, 5);
    this.guidance.lineStyle(1.5, 0xa3ffcd)
      .strokeRoundedRect(goal.x - 18, goal.y - 18, 36, 36, 5);

    const step = routeStep(this.map, location.position, waypoint.position);
    if (!step || sameTile(step, location.position)) return;

    const dx = step.tileX - location.position.tileX;
    const dy = step.tileY - location.position.tileY;
    const player = tileCenter(this.map, location.position);

    this.arrow
      .setText(dx > 0 ? "→" : dx < 0 ? "←" : dy > 0 ? "↓" : "↑")
      .setPosition(player.x + dx * 24, player.y + dy * 24)
      .setVisible(true);
  }
}
