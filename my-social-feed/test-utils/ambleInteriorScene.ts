/**
 * Phaser services used by the interior scene and its presentation layer.
 * Rendering operations are recorded while the real scene, composition,
 * movement, collisions, interaction and event listeners run.
 */
import * as Phaser from "phaser";
import { InteriorScene } from "@/app/amble/scenes/InteriorScene";
import { ART_DENSITY } from "@/app/amble/rendering/layeredWorld";
import type { InteriorMap } from "@/app/amble/data/schema";
import { TOWN } from "@/app/amble/data/town";
import {
  PHASER_HEIGHT_PX,
  PHASER_WIDTH_PX,
} from "@/app/amble/data/constants";
import { TILE_IDS, type TileId } from "@/app/amble/data/tileset";
import {
  buildWorldPlan,
  characterDepth,
  DEPTH,
  OBJECTS,
  type ObjectKind,
} from "@/app/amble/rendering/worldModel";
import {
  interiorCell,
  interiorPropFor,
  type InteriorProp,
} from "@/app/amble/rendering/interiorArt";
import {
  avatarSheetImage,
  avatarSheetTexture,
  supportPlayerWalkEvents,
} from "./ambleAvatarSheet";

export const TILE = 32;
export const centre = (tile: number) => tile * TILE + TILE / 2;
export const RETURN = { returnSpawnX: 1234, returnSpawnY: 567 };

export type InitData = Parameters<InteriorScene["init"]>[0];
export type BootData = Partial<InitData> & { interiorMapId: string };

type RecordedRect = {
  x: number;
  y: number;
  width: number;
  height: number;
};

type PaintedRect = RecordedRect & {
  color: string;
};

// Chunk traces use texture pixels. Scene assertions use logical world pixels.
function worldRect<T extends RecordedRect>(
  rect: T,
  image: { x: number; y: number },
): T {
  return {
    ...rect,
    x: image.x + Math.round(rect.x / ART_DENSITY),
    y: image.y + Math.round(rect.y / ART_DENSITY),
    width: Math.round(rect.width / ART_DENSITY),
    height: Math.round(rect.height / ART_DENSITY),
  };
}

function makeGraphics() {
  return {
    setDepth: jest.fn().mockReturnThis(),
    fillStyle: jest.fn().mockReturnThis(),
    fillRect: jest.fn().mockReturnThis(),
    fillRoundedRect: jest.fn().mockReturnThis(),
    fillEllipse: jest.fn().mockReturnThis(),
    fillCircle: jest.fn().mockReturnThis(),
    lineStyle: jest.fn().mockReturnThis(),
    lineBetween: jest.fn().mockReturnThis(),
    strokeRect: jest.fn().mockReturnThis(),
    strokeRoundedRect: jest.fn().mockReturnThis(),
    clear: jest.fn().mockReturnThis(),
  };
}

function makeText(scene: InteriorScene, x: number, y: number, text: string) {
  return {
    scene,
    x,
    y,
    text,
    width: text.length * 6 + 8,
    height: 14,
    scaleX: 1,
    scaleY: 1,
    visible: true,
    depth: 0,
    setOrigin: jest.fn().mockReturnThis(),
    setScale: jest.fn(function (
      this: { scaleX: number; scaleY: number },
      horizontal = 1,
      vertical = horizontal,
    ) {
      this.scaleX = horizontal;
      this.scaleY = vertical;
      return this;
    }),
    setDepth: jest.fn(function (this: { depth: number }, depth: number) {
      this.depth = depth;
      return this;
    }),
    setVisible: jest.fn(function (this: { visible: boolean }, visible: boolean) {
      this.visible = visible;
      return this;
    }),
    setPosition: jest.fn(function (
      this: { x: number; y: number },
      nextX: number,
      nextY: number,
    ) {
      this.x = nextX;
      this.y = nextY;
      return this;
    }),
    setText: jest.fn(function (this: { text: string }, value: string) {
      this.text = value;
      return this;
    }),
    destroy: jest.fn(),
  };
}

function makeImage(
  scene: InteriorScene,
  x: number,
  y: number,
  texture: string,
  frame?: string | number,
) {
  const imageEvents = avatarSheetImage(frame);

  return {
    ...imageEvents,
    scene: scene as InteriorScene | null,
    x,
    y,
    texture,
    depth: 0,
    visible: true,
    setOrigin: jest.fn().mockReturnThis(),
    setDisplaySize: jest.fn().mockReturnThis(),
    setDepth: jest.fn(function (this: { depth: number }, depth: number) {
      this.depth = depth;
      return this;
    }),
    setVisible: jest.fn(function (this: { visible: boolean }, visible: boolean) {
      this.visible = visible;
      return this;
    }),
    setPosition(nextX: number, nextY: number) {
      this.x = nextX;
      this.y = nextY;
      return this;
    },
    destroy: jest.fn(function (this: { scene: InteriorScene | null }) {
      if (!this.scene) return;

      imageEvents.emit(Phaser.GameObjects.Events.DESTROY, this);
      imageEvents.removeAllListeners();
      this.scene = null;
    }),
  };
}

/**
 * Keep the original geometry-only trace for existing assertions.
 * A second trace records colors for surface regression tests.
 */
function makeContext() {
  const rects: RecordedRect[] = [];
  const painted: PaintedRect[] = [];

  const stack: {
    x: number;
    y: number;
    alpha: number;
    fillStyle: string;
  }[] = [];

  let offsetX = 0;
  let offsetY = 0;

  return {
    rects,
    painted,
    stack,
    imageSmoothingEnabled: true,
    globalAlpha: 1,
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,

    save() {
      stack.push({
        x: offsetX,
        y: offsetY,
        alpha: this.globalAlpha,
        fillStyle: this.fillStyle,
      });
    },

    restore() {
      const state = stack.pop();
      if (!state) return;

      offsetX = state.x;
      offsetY = state.y;
      this.globalAlpha = state.alpha;
      this.fillStyle = state.fillStyle;
    },

    translate(x: number, y: number) {
      offsetX += x;
      offsetY += y;
    },

    fillRect(x: number, y: number, width: number, height: number) {
      const rect = {
        x: offsetX + x,
        y: offsetY + y,
        width,
        height,
      };

      rects.push(rect);
      painted.push({ ...rect, color: this.fillStyle });
    },

    beginPath: jest.fn(),
    rect: jest.fn(),
    clip: jest.fn(),
    ellipse: jest.fn(),
    fill: jest.fn(),
    moveTo: jest.fn(),
    lineTo: jest.fn(),
    quadraticCurveTo: jest.fn(),
    stroke: jest.fn(),
    drawImage: jest.fn(),
  };
}

function makeTexture(width: number, height: number) {
  const source = document.createElement("canvas");
  source.width = width;
  source.height = height;

  const context = makeContext();

  return {
    ...avatarSheetTexture(source, context),
    source,
    getSourceImage: () => source,
    getContext: () => context,
    refresh: jest.fn(),
    setFilter: jest.fn().mockReturnThis(),
  };
}

/**
 * Emulate the visible world rectangle following a centered, bounded
 * camera. The implementation is independent of the framing helper.
 */
function makeCamera() {
  let bounds = {
    x: 0,
    y: 0,
    width: PHASER_WIDTH_PX,
    height: PHASER_HEIGHT_PX,
  };

  const worldView = {
    x: 0,
    y: 0,
    width: PHASER_WIDTH_PX,
    height: PHASER_HEIGHT_PX,
  };

  // Real Phaser cameras are event emitters: the renderer lays out labels on PRE_RENDER.
  const emitter = new Phaser.Events.EventEmitter();
  const camera = {
    on: emitter.on.bind(emitter),
    off: emitter.off.bind(emitter),
    emit: emitter.emit.bind(emitter),
    width: PHASER_WIDTH_PX,
    height: PHASER_HEIGHT_PX,
    zoom: 1,
    worldView,

    setBackgroundColor: jest.fn().mockReturnThis(),

    setBounds: jest.fn((
      x: number,
      y: number,
      width: number,
      height: number,
    ) => {
      bounds = { x, y, width, height };
    }),

    setZoom: jest.fn((zoom: number) => {
      camera.zoom = zoom;
      worldView.width = camera.width / zoom;
      worldView.height = camera.height / zoom;
    }),

    startFollow: jest.fn(),
    setDeadzone: jest.fn(),

    centerOn: jest.fn((x: number, y: number) => {
      const width = camera.width / camera.zoom;
      const height = camera.height / camera.zoom;

      worldView.width = width;
      worldView.height = height;

      worldView.x = Math.max(
        bounds.x,
        Math.min(x - width / 2, bounds.x + bounds.width - width),
      );

      worldView.y = Math.max(
        bounds.y,
        Math.min(y - height / 2, bounds.y + bounds.height - height),
      );
    }),

    setLerp: jest.fn().mockReturnThis(),
    shakeEffect: { reset: jest.fn() },
    panEffect: { reset: jest.fn() },
    zoomEffect: { reset: jest.fn() },
  };

  return camera;
}

export function boot(data: BootData) {
  const scene = new InteriorScene();
  const keys = new Map<number, Phaser.Input.Keyboard.Key>();

  const key = (code: number) => {
    if (!keys.has(code)) {
      keys.set(code, new Phaser.Input.Keyboard.Key(null as never, code));
    }

    return keys.get(code)!;
  };

  const { KeyCodes } = Phaser.Input.Keyboard;
  const graphics: ReturnType<typeof makeGraphics>[] = [];
  const texts: ReturnType<typeof makeText>[] = [];
  const images: ReturnType<typeof makeImage>[] = [];

  const camera = makeCamera();

  const events = new Phaser.Events.EventEmitter();
  const host = document.createElement("div");
  const canvas = document.createElement("canvas");
  host.appendChild(canvas);
  host.dataset.paused = "false";

  const textureStore = new Map<string, ReturnType<typeof makeTexture>>();

  const textures = {
    exists: jest.fn((name: string) => textureStore.has(name)),
    get: jest.fn((name: string) => textureStore.get(name)),
    createCanvas: jest.fn((name: string, width: number, height: number) => {
      if (textureStore.has(name)) return null;

      const texture = makeTexture(width, height);
      textureStore.set(name, texture);
      return texture;
    }),
    remove: jest.fn((name: string) => {
      textureStore.delete(name);
    }),
  };

  const keyboard = {
    addKey: key,
    removeCapture: jest.fn(),
    resetKeys: jest.fn(() => {
      for (const current of keys.values()) current.reset();
    }),
    createCursorKeys: () => ({
      up: key(KeyCodes.UP),
      down: key(KeyCodes.DOWN),
      left: key(KeyCodes.LEFT),
      right: key(KeyCodes.RIGHT),
    }),
  };

  let stopped = false;

  const shutdown = () => {
    if (stopped) return;
    stopped = true;
    events.emit(Phaser.Scenes.Events.SHUTDOWN);
  };

  const start = jest.fn((_sceneKey: string, _data: unknown) => {
    shutdown();
  });

  Object.assign(scene, {
    game: { canvas },
    textures,
    add: {
      graphics: () => {
        const drawing = makeGraphics();
        graphics.push(drawing);
        return drawing;
      },
      text: (x: number, y: number, value: string) => {
        const label = makeText(scene, x, y, value);
        texts.push(label);
        return label;
      },
      image: (
        x: number,
        y: number,
        name: string,
        frame?: string | number,
      ) => {
        const image = makeImage(scene, x, y, name, frame);
        images.push(image);
        return image;
      },
    },
    cameras: { main: camera },
    input: { keyboard },
    scene: { start },
    events,
  });

  supportPlayerWalkEvents({ scene });

  function preRender() {
    camera.emit(Phaser.Cameras.Scene2D.Events.PRE_RENDER, camera);
  }

  function postUpdate(time = 0, deltaMs = 0) {
    events.emit(Phaser.Scenes.Events.POST_UPDATE, time, deltaMs);
    if (!stopped) preRender();
  }

  scene.init({ ...RETURN, ...data });
  scene.create();

  // Initial framing happens during create, after the player is attached.
  if (!stopped) preRender();

  const tap = (code: number) => {
    key(code).onDown(new KeyboardEvent("keydown"));
    scene.update(0, 0);
    if (!stopped) postUpdate();
    key(code).onUp(new KeyboardEvent("keyup"));
  };

  const avatar = () => {
    const player = images.find((image) => image.texture === "amble-player");

    if (!player) throw new Error("InteriorScene did not create the player image");

    return player;
  };

  const backgroundRects = (): RecordedRect[] =>
    images
      .filter((image) => image.texture.includes("-back-"))
      .flatMap((image) => {
        const texture = textureStore.get(image.texture);

        if (!texture) {
          throw new Error(`Missing background texture ${image.texture}`);
        }

        return texture.getContext().rects.map((rect) =>
          worldRect(rect, image));
      });

  const backgroundPaint = (): PaintedRect[] =>
    images
      .filter((image) => image.texture.includes("-back-"))
      .flatMap((image) => {
        const texture = textureStore.get(image.texture);

        if (!texture) {
          throw new Error(`Missing background texture ${image.texture}`);
        }

        return texture.getContext().painted.map((rect) =>
          worldRect(rect, image));
      });

  return {
    scene,
    start,
    camera,
    graphics,
    texts,
    images,
    textures,
    get texture() {
      const playerTexture = textureStore.get("amble-player");

      if (!playerTexture) {
        throw new Error("InteriorScene did not create the player texture");
      }

      return playerTexture;
    },
    backgroundRects,
    backgroundPaint,
    canvas,
    host,
    keyboard,
    key,
    tap,
    postUpdate,
    preRender,
    avatar,
    shutdown,
  };
}

const ANCHOR_FILLS: Partial<Record<ObjectKind, RecordedRect>> = {
  door: { x: 3, y: 3, width: 26, height: 36 },
  sign: { x: 5, y: 6, width: 22, height: 14 },
  bench: { x: 2, y: 6, width: 28, height: 4 },
  tree: { x: 25, y: 33, width: 14, height: 37 },
  lamp: { x: 13, y: 17, width: 6, height: 40 },
  shelf: { x: 2, y: 4, width: 28, height: 40 },
  table: { x: 2, y: 7, width: 28, height: 15 },
  marker: { x: 5, y: 6, width: 22, height: 19 },
  venue: { x: 5, y: 6, width: 22, height: 19 },
};

const PROP_FILLS: Record<InteriorProp, RecordedRect> = {
  notice: { x: 4, y: 4, width: 24, height: 20 },
  plaque: { x: 7, y: 3, width: 18, height: 9 },
  leaflets: { x: 8, y: 8, width: 16, height: 19 },
  book: { x: 4, y: 8, width: 24, height: 13 },
  planter: { x: 9, y: 16, width: 14, height: 11 },
  inscription: { x: 5, y: 7, width: 22, height: 17 },
};

function anchorSeed(id: string): number {
  let result = 17;

  for (let i = 0; i < id.length; i += 1) {
    result = (Math.imul(result, 31) + id.charCodeAt(i)) >>> 0;
  }

  return result;
}

/**
 * Check the painted chunks and resident images so a legacy fallback
 * cannot satisfy these assertions.
 */
export function expectLayeredInterior(
  world: ReturnType<typeof boot>,
  room: InteriorMap,
) {
  const { images, textures, backgroundRects } = world;
  const plan = buildWorldPlan(room, TOWN);

  expect(plan.renderer).toBe("layered");

  const chunks = images.filter((image) => image.texture.includes("-back-"));
  expect(chunks.length).toBeGreaterThan(0);

  for (const chunk of chunks) {
    expect(chunk.setOrigin).toHaveBeenCalledWith(0, 0);
    expect(chunk.depth).toBe(DEPTH.ground);
    expect(chunk.destroy).not.toHaveBeenCalled();

    const texture = textures.get(chunk.texture);
    expect(texture).toBeDefined();
    expect(texture!.refresh).toHaveBeenCalledTimes(1);
    expect(texture!.getContext().imageSmoothingEnabled).toBe(false);
    expect(texture!.getContext().stack).toHaveLength(0);
    expect(texture!.getContext().globalAlpha).toBe(1);
    expect(texture!.setFilter).toHaveBeenCalledWith(
      Phaser.Textures.FilterMode.NEAREST,
    );
  }

  const rects = backgroundRects();

  const ground = rects.filter((rect) =>
    rect.width === TILE && rect.height === TILE,
  );

  expect(ground).toHaveLength(room.width * room.height);

  const paintedTiles = new Set(ground.map(({ x, y }) => `${x},${y}`));

  for (let row = 0; row < room.height; row += 1) {
    for (let col = 0; col < room.width; col += 1) {
      expect(paintedTiles.has(`${col * TILE},${row * TILE}`)).toBe(true);
    }
  }

  const residents = images.filter((image) =>
    image.texture.includes("-resident-"),
  );

  expect(residents).toHaveLength(
    room.entities.filter((entity) =>
      entity.type === "npc" && !entity.interiorMapId,
    ).length,
  );

  for (const entity of room.entities) {
    const x = centre(entity.position.tileX);
    const y = centre(entity.position.tileY);

    if (entity.type === "npc" && !entity.interiorMapId) {
      const resident = residents.find((image) =>
        image.x === x && image.y === y,
      );

      expect(resident).toBeDefined();
      expect(resident!.depth).toBe(
        characterDepth(y + 14.4, room.height * TILE),
      );

      expect(resident!.setDisplaySize).toHaveBeenCalledWith(25.6, 32);
      expect(resident!.destroy).not.toHaveBeenCalled();

      const texture = textures.get(resident!.texture);
      expect(texture).toBeDefined();
      expect(texture!.refresh).toHaveBeenCalledTimes(1);
      expect(texture!.getContext().rects).toContainEqual({
        x: 8,
        y: 18,
        width: 16,
        height: 11,
      });
      continue;
    }

    const placement = plan.objects.find((item) => item.entityId === entity.id);

    expect(placement).toBeDefined();
    expect(placement!.position).toEqual(entity.position);

    const kind = placement!.kind;
    const { anchor } = OBJECTS[kind];
    const { tileX, tileY } = entity.position;
    const tile = room.layers.ground[tileY][tileX] as TileId;
    const cell = interiorCell(room, tileX, tileY, true);

    const prop = interiorPropFor(
      kind,
      tile,
      cell,
      anchorSeed(entity.id),
    );

    const fill = prop ? PROP_FILLS[prop] : ANCHOR_FILLS[kind];

    expect(fill).toBeDefined();

    expect(rects).toContainEqual({
      x: x - anchor.x + fill!.x,
      y: y - anchor.y + fill!.y,
      width: fill!.width,
      height: fill!.height,
    });

    if (kind === "sign" && tile === TILE_IDS.FENCE && cell.counter) {
      expect(prop).toBe("plaque");
    }
  }
}
