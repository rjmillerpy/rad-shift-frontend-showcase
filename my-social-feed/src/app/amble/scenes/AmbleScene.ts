import * as Phaser from "phaser";
import {
  COORDINATE_AXES_DEFAULT_VISIBLE,
  COORDINATE_AXES_TOGGLE_EVENT,
  INTERACT_EVENT,
  PLACEHOLDER_TILE_SIZE_PX,
  SCENE_KEYS,
} from "../data/constants";
import { TOWN } from "../data/town";
import type { EntityAnchor, MapManifest } from "../data/schema";
import { isAvatarBoxBlocked } from "../systems/collision";
import { RoamingNpcSystem } from "../systems/roamingNpcs";
import {
  bindGameKeyboard,
  createMovementKeys,
  followWithCamera,
  gameOwnsKeyboard,
  keysDown,
  listenForDialogue,
  listenForZoom,
  listenUntilShutdown,
  type MovementKeys,
} from "./sceneControls";
import {
  dashStepPixels,
  directionFromKeys,
  initialDashState,
  isDashActive,
  moveWithCollision,
  stepPixels,
  tryStartDash,
  type DashState,
} from "../systems/movement";
import {
  findInteractableEntity,
  tileFromPixel,
  updateFacing,
  type Facing,
} from "../systems/interaction";
import {
  arrivalFor,
  interactionPrompt,
  tileCenter,
} from "../systems/places";
import { WorldPresentation } from "./worldPresentation";
import { createWorldRenderer } from "../rendering/layeredWorld";
import { bindWorldMotion } from "../rendering/motion";

const HALF_SIZE = PLACEHOLDER_TILE_SIZE_PX / 2;

export class AmbleScene extends Phaser.Scene {
  private readonly map: MapManifest = TOWN.map;
  private avatar!: Phaser.GameObjects.Image;
  private keys: MovementKeys | null = null;
  private dashState: DashState = initialDashState();
  private facing: Facing = "east";
  private paused = false;
  private returnSpawn: { x: number; y: number } | null = null;
  private roamingNpcs: RoamingNpcSystem | null = null;
  private motionReduced = false;
  private presentation!: WorldPresentation;

  constructor() {
    super({ key: SCENE_KEYS.AMBLE });
  }

  init(data?: { returnSpawnX?: number; returnSpawnY?: number }): void {
    const x = data?.returnSpawnX;
    const y = data?.returnSpawnY;

    this.returnSpawn =
      typeof x === "number" && typeof y === "number" &&
      Number.isFinite(x) && Number.isFinite(y)
        ? { x, y }
        : null;

    this.keys = null;
    this.paused = false;
    this.facing = this.returnSpawn ? "south" : "east";
    this.dashState = initialDashState();
    this.roamingNpcs = null;
  }

  create(): void {
    const renderer = createWorldRenderer(this, this.map);

    if (process.env.NODE_ENV === "development") {
      this.drawCoordinateAxes();
      listenForZoom(this);
    }

    const spawn = this.pickSpawnPosition();
    this.avatar = renderer.createPlayer(spawn.x, spawn.y);
    followWithCamera(this, this.map.cameraBounds, this.avatar);
    this.cameras.main.centerOn(spawn.x, spawn.y);

    bindWorldMotion(this, (reduced) => {
      this.motionReduced = reduced;
      renderer.setReducedMotion(reduced);
      this.roamingNpcs?.setStill(reduced);
    });

    this.keys = createMovementKeys(this);
    listenForDialogue(this, (open) => {
      this.paused = open;
      if (open) this.dashState = initialDashState();
    });
    bindGameKeyboard(this, () => this.paused);

    this.presentation = new WorldPresentation(this, this.map);

    const roamers = new RoamingNpcSystem(this, this.map, {
      parkBounds: TOWN.parkBounds,
      layered: renderer.layered,
    });

    roamers.setStill(this.motionReduced);
    this.roamingNpcs = roamers;

    const cleanup = () => {
      roamers.destroyAll();

      if (this.roamingNpcs === roamers) this.roamingNpcs = null;

      this.events.off(Phaser.Scenes.Events.SHUTDOWN, cleanup);
      this.events.off(Phaser.Scenes.Events.DESTROY, cleanup);
    };

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup);
    this.events.once(Phaser.Scenes.Events.DESTROY, cleanup);

    this.presentTarget();
  }

  update(time: number, deltaMs: number): void {
    if (!this.avatar || !this.presentation) return;

    const keys = this.keys;
    const ownsInput = !this.paused && gameOwnsKeyboard(this);

    const interact = keys
      ? Phaser.Input.Keyboard.JustDown(keys.interactKey)
      : false;

    const dash = keys
      ? Phaser.Input.Keyboard.JustDown(keys.shiftKey)
      : false;

    if (keys && ownsInput) {
      const direction = directionFromKeys(keysDown(keys));
      const moving = direction.dx !== 0 || direction.dy !== 0;

      if (dash) {
        this.dashState = tryStartDash(this.dashState, time, moving);
      }

      if (moving) {
        this.facing = updateFacing(this.facing, direction);

        const distance = isDashActive(this.dashState, time)
          ? dashStepPixels(deltaMs)
          : stepPixels(deltaMs);

        const next = moveWithCollision(
          { x: this.avatar.x, y: this.avatar.y },
          direction,
          distance,
          (x, y) =>
            isAvatarBoxBlocked(this.map, x, y, HALF_SIZE) ||
            (this.roamingNpcs?.isBlockedByRoamer(x, y, HALF_SIZE) ?? false),
        );

        this.avatar.setPosition(next.x, next.y);
      }
    } else if (keys) {
      this.input.keyboard?.resetKeys();
    }

    this.roamingNpcs?.update(
      deltaMs,
      (x, y) => isAvatarBoxBlocked(this.map, x, y, HALF_SIZE),
    );

    const target = this.presentTarget();

    if (ownsInput && interact && target) this.interact(target);
  }

  private presentTarget(): EntityAnchor | null {
    const position = tileFromPixel(
      this.avatar.x,
      this.avatar.y,
      this.map.tileWidth,
    );

    const target = findInteractableEntity(
      position.tileX,
      position.tileY,
      this.facing,
      [
        ...this.map.entities,
        ...(this.roamingNpcs?.getInteractableEntities() ?? []),
      ],
    );

    this.presentation.update(
      { mapId: this.map.id, position, outside: position },
      target
        ? {
            id: target.id,
            position: target.position,
            label: interactionPrompt(target),
          }
        : null,
    );

    return target;
  }

  private interact(entity: EntityAnchor): void {
    if (entity.interiorMapId) {
      this.scene.start(SCENE_KEYS.INTERIOR, {
        interiorMapId: entity.interiorMapId,
        buildingId: entity.id,
        returnSpawnX: this.avatar.x,
        returnSpawnY: this.avatar.y,
      });
      return;
    }

    window.dispatchEvent(new CustomEvent(INTERACT_EVENT, {
      detail: { entity },
    }));
  }

  private pickSpawnPosition(): { x: number; y: number } {
    const saved = this.returnSpawn;
    this.returnSpawn = null;

    if (saved && !isAvatarBoxBlocked(this.map, saved.x, saved.y, HALF_SIZE)) {
      return saved;
    }

    return tileCenter(this.map, arrivalFor());
  }

  private drawCoordinateAxes(): void {
    const { width, height, tileWidth, tileHeight } = this.map;
    const group = this.add.group();
    const grid = this.add.graphics().setDepth(49);

    grid.lineStyle(1, 0x2be0e0, 0.6);

    for (let x = 0; x <= width; x += 5) {
      grid.lineBetween(x * tileWidth, 0, x * tileWidth, height * tileHeight);
    }

    for (let y = 0; y <= height; y += 5) {
      grid.lineBetween(0, y * tileHeight, width * tileWidth, y * tileHeight);
    }

    group.add(grid);

    for (let y = 0; y <= height; y += 10) {
      for (let x = 0; x <= width; x += 10) {
        group.add(this.add.text(x * tileWidth, y * tileHeight, `${x},${y}`, {
          fontSize: "10px",
          color: "#000000",
          backgroundColor: "#ffff33",
        }).setDepth(50));
      }
    }

    group.setVisible(COORDINATE_AXES_DEFAULT_VISIBLE);

    listenUntilShutdown(this, {
      [COORDINATE_AXES_TOGGLE_EVENT]: (event) => {
        const visible = (event as CustomEvent<{ visible?: boolean }>).detail?.visible;

        if (typeof visible === "boolean") group.setVisible(visible);
      },
    });
  }
}
