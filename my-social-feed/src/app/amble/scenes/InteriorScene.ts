import * as Phaser from "phaser";
import {
  INTERACT_EVENT,
  PLACEHOLDER_TILE_SIZE_PX,
  SCENE_KEYS,
} from "../data/constants";
import { getInterior } from "../data/maps/interiors/registry";
import { TOWN } from "../data/town";
import type {
  EntityAnchor,
  InteriorMap,
  Staircase,
  TilePosition,
} from "../data/schema";
import {
  bindGameKeyboard,
  createMovementKeys,
  followWithCamera,
  gameOwnsKeyboard,
  keysDown,
  listenForDialogue,
  listenForZoom,
  type MovementKeys,
} from "./sceneControls";
import { isAvatarBoxBlocked } from "../systems/collision";
import { props, ROOM_EVENT, visitRoom } from "../systems/favours";
import { pixels } from "../systems/propArt";
import {
  directionFromKeys,
  moveWithCollision,
  stepPixels,
} from "../systems/movement";
import {
  findInteractableEntity,
  tileFromPixel,
  updateFacing,
  type Facing,
} from "../systems/interaction";
import {
  interactionPrompt,
  sameTile,
  stairPrompt,
  streetName,
  tileCenter,
} from "../systems/places";
import { WorldPresentation } from "./worldPresentation";
import { createWorldRenderer } from "../rendering/layeredWorld";
import { bindWorldMotion } from "../rendering/motion";
import { configureInteriorCamera } from "../rendering/interiorCamera";

const HALF_SIZE = PLACEHOLDER_TILE_SIZE_PX / 2;

type InteriorStart = {
  interiorMapId: string;
  buildingId?: string;
  returnSpawnX: number;
  returnSpawnY: number;
  spawnTileX?: number;
  spawnTileY?: number;
  spawnFacing?: Facing;
};

type Target =
  | { kind: "stairs"; stair: Staircase; index: number }
  | { kind: "exit" }
  | { kind: "entity"; entity: EntityAnchor };

export class InteriorScene extends Phaser.Scene {
  private interior: InteriorMap | null = null;
  private startData!: InteriorStart;
  private avatar!: Phaser.GameObjects.Image;
  private keys: MovementKeys | null = null;
  private facing: Facing = "north";
  private paused = false;
  private presentation!: WorldPresentation;

  constructor() {
    super({ key: SCENE_KEYS.INTERIOR });
  }

  init(data: InteriorStart): void {
    this.startData = data;
    this.interior = getInterior(data.interiorMapId);
    this.facing = data.spawnFacing ?? this.interior?.entryFacing ?? "north";
    this.keys = null;
    this.paused = false;
  }

  create(): void {
    const room = this.interior;

    if (!room) {
      this.leave();
      return;
    }

    const renderer = createWorldRenderer(this, room);

    const spawn = tileCenter(room, {
      tileX: this.startData.spawnTileX ?? room.exitTile.tileX,
      tileY: this.startData.spawnTileY ?? room.exitTile.tileY,
    });

    this.avatar = renderer.createPlayer(spawn.x, spawn.y);

    followWithCamera(this, room.cameraBounds, this.avatar);

    if (renderer.layered) {
      configureInteriorCamera(this, room.cameraBounds, this.avatar);
    } else {
      this.cameras.main.centerOn(spawn.x, spawn.y);
    }

    bindWorldMotion(this, renderer.setReducedMotion);

    this.keys = createMovementKeys(this);

    listenForDialogue(this, (open) => {
      this.paused = open;
    });

    bindGameKeyboard(this, () => this.paused);

    if (process.env.NODE_ENV === "development") listenForZoom(this);

    this.presentation = new WorldPresentation(this, room);
    this.presentTarget(room);

    const decorations = visitRoom(room);
    if (decorations) {
      const art = this.add.graphics();
      const size = Math.min(room.tileWidth, room.tileHeight) / 10;
      for (const prop of props) {
        const center = tileCenter(room, decorations.layout[prop]);
        for (const pixel of pixels(prop)) {
          art.fillStyle(pixel.color);
          art.fillRect(
            center.x + (pixel.x - 3.5) * size,
            center.y + (pixel.y - 3) * size,
            size, size,
          );
        }
      }
      if (decorations.visit) {
        window.dispatchEvent(new CustomEvent(ROOM_EVENT, {
          detail: decorations.visit,
        }));
      }
    }
  }

  update(_time: number, deltaMs: number): void {
    const room = this.interior;

    if (!room || !this.avatar || !this.presentation) return;

    const keys = this.keys;
    const ownsInput = !this.paused && gameOwnsKeyboard(this);

    const interact = keys
      ? Phaser.Input.Keyboard.JustDown(keys.interactKey)
      : false;

    if (keys && ownsInput) {
      const direction = directionFromKeys(keysDown(keys));

      if (direction.dx !== 0 || direction.dy !== 0) {
        this.facing = updateFacing(this.facing, direction);

        const next = moveWithCollision(
          { x: this.avatar.x, y: this.avatar.y },
          direction,
          stepPixels(deltaMs),
          (x, y) => isAvatarBoxBlocked(room, x, y, HALF_SIZE),
        );

        this.avatar.setPosition(next.x, next.y);
      }
    } else if (keys) {
      this.input.keyboard?.resetKeys();
    }

    const target = this.presentTarget(room);

    if (!ownsInput || !interact || !target) return;

    if (target.kind === "exit") {
      this.leave();
    } else if (target.kind === "stairs") {
      const { stair } = target;

      this.scene.start(SCENE_KEYS.INTERIOR, {
        ...this.startData,
        interiorMapId: stair.targetMapId,
        spawnTileX: stair.targetTileX,
        spawnTileY: stair.targetTileY,
        spawnFacing: stair.targetFacing,
      });
    } else {
      window.dispatchEvent(new CustomEvent(INTERACT_EVENT, {
        detail: { entity: target.entity },
      }));
    }
  }

  private outsidePosition(): TilePosition {
    return tileFromPixel(
      this.startData.returnSpawnX,
      this.startData.returnSpawnY,
      TOWN.map.tileWidth,
    );
  }

  private presentTarget(room: InteriorMap): Target | null {
    const position = tileFromPixel(this.avatar.x, this.avatar.y, room.tileWidth);
    const outside = this.outsidePosition();

    const location = {
      mapId: room.id,
      position,
      outside,
      buildingId: this.startData.buildingId,
    };

    const stairs = room.staircases ?? [];
    const index = stairs.findIndex((stair) => sameTile(stair, position));

    if (index >= 0) {
      const stair = stairs[index];

      this.presentation.update(location, {
        id: `__stair_${index}__`,
        position: stair,
        label: stairPrompt(stair),
      });

      return { kind: "stairs", stair, index };
    }

    if (sameTile(room.exitTile, position)) {
      this.presentation.update(location, {
        id: "__exit__",
        position,
        label: `E · Back to ${streetName(outside)}`,
      });

      return { kind: "exit" };
    }

    const entity = findInteractableEntity(
      position.tileX,
      position.tileY,
      this.facing,
      room.entities,
    );

    this.presentation.update(location, entity
      ? {
          id: entity.id,
          position: entity.position,
          label: interactionPrompt(entity),
        }
      : null);

    return entity ? { kind: "entity", entity } : null;
  }

  private leave(): void {
    this.scene.start(SCENE_KEYS.AMBLE, {
      returnSpawnX: this.startData.returnSpawnX,
      returnSpawnY: this.startData.returnSpawnY,
    });
  }
}
