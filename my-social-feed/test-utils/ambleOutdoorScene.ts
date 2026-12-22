import * as Phaser from "phaser";
import type {
  EntityAnchor,
  MapManifest,
  TilePosition,
} from "@/app/amble/data/schema";
import { TILE_IDS, type TileId } from "@/app/amble/data/tileset";
import { AmbleScene } from "@/app/amble/scenes/AmbleScene";
import {
  avatarSheetImage,
  avatarSheetTexture,
  supportPlayerWalkEvents,
} from "./ambleAvatarSheet";

export const tile = (tileX: number, tileY: number): TilePosition => ({
  tileX,
  tileY,
});

export const centre = (coordinate: number): number => coordinate * 32 + 16;

export function fixture(
  width = 10,
  height = 10,
  entities: EntityAnchor[] = [],
  surface: TileId = TILE_IDS.GRASS,
): MapManifest {
  return {
    id: "fixture-outdoors",
    width,
    height,
    tileWidth: 32,
    tileHeight: 32,
    tilesetRefs: [],
    entities,
    cameraBounds: {
      x: 0,
      y: 0,
      width: width * 32,
      height: height * 32,
    },
    layers: {
      ground: Array.from(
        { length: height },
        () => Array<number>(width).fill(surface),
      ),
      collision: Array.from(
        { length: height },
        () => Array<0 | 1>(width).fill(0),
      ),
    },
  };
}

export type Paint = {
  kind: "rect" | "ellipse" | "line" | "curve";
  color: string;
  alpha: number;
  args: number[];
};

export function recordingContext() {
  const paint: Paint[] = [];
  const copies: { source: CanvasImageSource; args: number[] }[] = [];

  type State = {
    x: number;
    y: number;
    alpha: number;
    fill: string;
    stroke: string;
    width: number;
  };

  const stack: State[] = [];
  let offsetX = 0;
  let offsetY = 0;
  let path: number[] = [];
  let curve = false;

  const context = {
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
        fill: this.fillStyle,
        stroke: this.strokeStyle,
        width: this.lineWidth,
      });
    },

    restore() {
      const state = stack.pop();
      if (!state) throw new Error("Unbalanced canvas restore");
      offsetX = state.x;
      offsetY = state.y;
      this.globalAlpha = state.alpha;
      this.fillStyle = state.fill;
      this.strokeStyle = state.stroke;
      this.lineWidth = state.width;
    },

    translate(x: number, y: number) {
      offsetX += x;
      offsetY += y;
    },

    fillRect(x: number, y: number, w: number, h: number) {
      paint.push({
        kind: "rect",
        color: this.fillStyle,
        alpha: this.globalAlpha,
        args: [x + offsetX, y + offsetY, w, h],
      });
    },

    beginPath() {
      path = [];
      curve = false;
    },

    rect: jest.fn(),
    clip: jest.fn(),

    ellipse(x: number, y: number, rx: number, ry: number) {
      path = [x + offsetX, y + offsetY, rx, ry];
    },

    fill() {
      paint.push({
        kind: "ellipse",
        color: this.fillStyle,
        alpha: this.globalAlpha,
        args: [...path],
      });
    },

    moveTo(x: number, y: number) {
      path = [x + offsetX, y + offsetY];
    },

    lineTo(x: number, y: number) {
      path.push(x + offsetX, y + offsetY);
    },

    quadraticCurveTo(cx: number, cy: number, x: number, y: number) {
      curve = true;
      path.push(cx + offsetX, cy + offsetY, x + offsetX, y + offsetY);
    },

    stroke() {
      paint.push({
        kind: curve ? "curve" : "line",
        color: this.strokeStyle,
        alpha: this.globalAlpha,
        args: [...path, this.lineWidth],
      });
    },

    drawImage(source: CanvasImageSource, ...args: number[]) {
      copies.push({ source, args });
    },
  };

  return {
    ctx: context as unknown as CanvasRenderingContext2D,
    paint,
    copies,
    stack,
  };
}

function texture(width: number, height: number) {
  const source = document.createElement("canvas");
  source.width = width;
  source.height = height;
  const recording = recordingContext();

  return {
    ...recording,
    ...avatarSheetTexture(source, recording.ctx),
    source,
    getSourceImage: () => source,
    getContext: () => recording.ctx,
    refresh: jest.fn(),
    setFilter: jest.fn().mockReturnThis(),
  };
}

export type GraphicOperation = {
  kind: string;
  color: number;
  alpha: number;
  width: number;
  args: number[];
};

function graphic() {
  const operations: GraphicOperation[] = [];
  let color = 0;
  let alpha = 1;
  let width = 0;

  const result = {
    depth: 0,
    operations,
    clears: 0,

    setDepth(value: number) {
      this.depth = value;
      return this;
    },

    fillStyle(value: number, opacity = 1) {
      color = value;
      alpha = opacity;
      width = 0;
      return this;
    },

    lineStyle(size: number, value: number, opacity = 1) {
      color = value;
      alpha = opacity;
      width = size;
      return this;
    },

    draw(kind: string, args: number[]) {
      operations.push({ kind, args, color, alpha, width });
      return this;
    },

    fillRect(...args: number[]) {
      return this.draw("fillRect", args);
    },

    fillRoundedRect(...args: number[]) {
      return this.draw("fillRoundedRect", args);
    },

    fillEllipse(...args: number[]) {
      return this.draw("fillEllipse", args);
    },

    fillCircle(...args: number[]) {
      return this.draw("fillCircle", args);
    },

    strokeRect(...args: number[]) {
      return this.draw("strokeRect", args);
    },

    strokeRoundedRect(...args: number[]) {
      return this.draw("strokeRoundedRect", args);
    },

    lineBetween(...args: number[]) {
      return this.draw("lineBetween", args);
    },

    clear() {
      this.clears += 1;
      operations.length = 0;
      return this;
    },
  };

  return result;
}

function display(
  scene: Phaser.Scene,
  x: number,
  y: number,
  name: string,
  kind: "image" | "text" | "rectangle",
  frame?: string | number,
) {
  const imageEvents = avatarSheetImage(frame);

  const object = {
    ...imageEvents,
    scene: scene as Phaser.Scene | null,
    kind,
    x,
    y,
    texture: kind === "image" ? name : "",
    text: kind === "text" ? name : "",
    width: kind === "text" ? name.length * 6 + 8 : 0,
    height: kind === "text" ? 14 : 0,
    scaleX: 1,
    scaleY: 1,
    color: 0,
    style: {} as Record<string, unknown>,
    visible: true,
    depth: 0,
    originX: 0.5,
    originY: 0.5,

    setDepth(value: number) {
      this.depth = value;
      return this;
    },

    setOrigin(horizontal: number, vertical = horizontal) {
      this.originX = horizontal;
      this.originY = vertical;
      return this;
    },

    setScale(horizontal = 1, vertical = horizontal) {
      this.scaleX = horizontal;
      this.scaleY = vertical;
      return this;
    },

    setDisplaySize(w: number, h: number) {
      this.width = w;
      this.height = h;
      return this;
    },

    setPosition(nextX: number, nextY: number) {
      this.x = nextX;
      this.y = nextY;
      return this;
    },

    setText(value: string) {
      this.text = value;
      this.width = value.length * 6 + 8;
      return this;
    },

    setVisible(value: boolean) {
      this.visible = value;
      return this;
    },

    destroy: jest.fn(function (this: { scene: Phaser.Scene | null }) {
      if (!this.scene) return;

      imageEvents.emit(Phaser.GameObjects.Events.DESTROY, this);
      imageEvents.removeAllListeners();
      this.scene = null;
    }),
  };

  // The roamer renderer uses instanceof to select the sprite foot offset.
  // Keep the recorded methods and initialized emitter as own properties.
  if (kind === "image") {
    Object.setPrototypeOf(object, Phaser.GameObjects.Image.prototype);
  }

  return object;
}

export type Display = ReturnType<typeof display>;

function makeCamera(width: number, height: number) {
  let bounds = { x: 0, y: 0, width, height };

  // Real Phaser cameras are event emitters: the renderer lays out labels on PRE_RENDER.
  const emitter = new Phaser.Events.EventEmitter();
  const camera = {
    on: emitter.on.bind(emitter),
    off: emitter.off.bind(emitter),
    emit: emitter.emit.bind(emitter),
    width,
    height,
    zoom: 1,
    worldView: { x: 0, y: 0, width, height },

    setBounds: jest.fn((x: number, y: number, w: number, h: number) => {
      bounds = { x, y, width: w, height: h };
    }),

    setZoom: jest.fn((zoom: number) => {
      camera.zoom = zoom;
      camera.worldView.width = camera.width / zoom;
      camera.worldView.height = camera.height / zoom;
    }),

    centerOn: jest.fn((x: number, y: number) => {
      const w = camera.width / camera.zoom;
      const h = camera.height / camera.zoom;

      Object.assign(camera.worldView, {
        width: w,
        height: h,
        x: Math.max(bounds.x, Math.min(x - w / 2, bounds.x + bounds.width - w)),
        y: Math.max(bounds.y, Math.min(y - h / 2, bounds.y + bounds.height - h)),
      });
    }),

    startFollow: jest.fn(),
    setDeadzone: jest.fn(),
    setLerp: jest.fn(),
    shakeEffect: { reset: jest.fn() },
    panEffect: { reset: jest.fn() },
    zoomEffect: { reset: jest.fn() },
  };

  return camera;
}

export function outdoorHarness(width = 960, height = 640) {
  const scene = new AmbleScene();
  const events = new Phaser.Events.EventEmitter();
  const camera = makeCamera(width, height);
  const host = document.createElement("div");
  const canvas = document.createElement("canvas");
  host.appendChild(canvas);
  document.body.appendChild(host);
  host.dataset.reducedMotion = "false";

  const graphics: ReturnType<typeof graphic>[] = [];
  const images: Display[] = [];
  const texts: Display[] = [];
  const rectangles: Display[] = [];
  const store = new Map<string, ReturnType<typeof texture>>();

  const textures = {
    exists: jest.fn((name: string) => store.has(name)),
    get: jest.fn((name: string) => store.get(name)),

    createCanvas: jest.fn((
      name: string,
      w: number,
      h: number,
    ): ReturnType<typeof texture> | null => {
      if (store.has(name)) return null;
      const created = texture(w, h);
      store.set(name, created);
      return created;
    }),

    remove: jest.fn((name: string) => {
      store.delete(name);
    }),
  };

  const add = {
    graphics() {
      const drawing = graphic();
      graphics.push(drawing);
      return drawing;
    },

    image(x: number, y: number, name: string, frame?: string | number) {
      const image = display(scene, x, y, name, "image", frame);
      images.push(image);
      return image;
    },

    text(
      x: number,
      y: number,
      value: string,
      style: Record<string, unknown> = {},
    ) {
      const label = display(scene, x, y, value, "text");
      label.style = style;
      texts.push(label);
      return label;
    },

    rectangle(x: number, y: number, w: number, h: number, color: number) {
      const rectangle = display(scene, x, y, "", "rectangle");
      rectangle.color = color;
      rectangle.setDisplaySize(w, h);
      rectangles.push(rectangle);
      return rectangle;
    },
  };

  const keys = new Map<number, Phaser.Input.Keyboard.Key>();
  const codes = Phaser.Input.Keyboard.KeyCodes;

  function key(code: number) {
    let current = keys.get(code);
    if (!current) {
      current = new Phaser.Input.Keyboard.Key(null as never, code);
      keys.set(code, current);
    }
    return current;
  }

  const keyboard = {
    addKey: key,
    removeCapture: jest.fn(),
    createCursorKeys: () => ({
      up: key(codes.UP),
      down: key(codes.DOWN),
      left: key(codes.LEFT),
      right: key(codes.RIGHT),
    }),
    resetKeys: jest.fn(() => {
      for (const current of keys.values()) current.reset();
    }),
  };

  const input: { keyboard: typeof keyboard | null } = { keyboard };
  let stopped = false;

  function shutdown() {
    if (stopped) return;
    stopped = true;
    events.emit(Phaser.Scenes.Events.SHUTDOWN);
  }

  const start = jest.fn((_key: string, _data: unknown) => {
    shutdown();
  });

  Object.assign(scene, {
    events,
    game: { canvas },
    cameras: { main: camera },
    input,
    textures,
    add,
    scene: { start },
  });

  supportPlayerWalkEvents({ scene });

  function boot(data?: Parameters<AmbleScene["init"]>[0]) {
    scene.init(data);
    scene.create();
    if (!stopped) postUpdate();
  }

  function avatar() {
    const player = images.find((image) => image.texture === "amble-player");
    if (!player) throw new Error("Missing outdoor player");
    return player;
  }

  function layer(depth: number) {
    const drawing = graphics.find((item) => item.depth === depth);
    if (!drawing) throw new Error(`Missing graphics at depth ${depth}`);
    return drawing;
  }

  function imageTexture(image: Display) {
    const result = store.get(image.texture);
    if (!result) throw new Error(`Missing texture ${image.texture}`);
    return result;
  }

  function down(code: number) {
    key(code).onDown(new KeyboardEvent("keydown"));
  }

  function up(code: number) {
    key(code).onUp(new KeyboardEvent("keyup"));
  }

  function tap(code: number, time = 1000) {
    down(code);
    scene.update(time, 0);
    if (!stopped) postUpdate();
    up(code);
  }

  function preRender() {
    camera.emit(Phaser.Cameras.Scene2D.Events.PRE_RENDER, camera);
  }

  function postUpdate(time = 0, deltaMs = 0) {
    events.emit(Phaser.Scenes.Events.POST_UPDATE, time, deltaMs);
    if (!stopped) preRender();
  }

  function dispose() {
    shutdown();
    events.emit(Phaser.Scenes.Events.DESTROY);
    events.removeAllListeners();
    host.remove();
  }

  return {
    scene,
    camera,
    events,
    host,
    canvas,
    textures,
    store,
    graphics,
    images,
    texts,
    rectangles,
    add,
    codes,
    keyboard,
    input,
    start,
    boot,
    avatar,
    imageTexture,
    layer,
    down,
    up,
    tap,
    postUpdate,
    preRender,
    shutdown,
    dispose,
  };
}

export type OutdoorHarness = ReturnType<typeof outdoorHarness>;

export function captureEvents<T>(type: string) {
  const details: T[] = [];

  const handler = (event: Event) => {
    details.push((event as CustomEvent<T>).detail);
  };

  window.addEventListener(type, handler);

  return {
    details,
    remove: () => window.removeEventListener(type, handler),
  };
}

export function send(type: string, detail?: unknown) {
  window.dispatchEvent(new CustomEvent(type, { detail }));
}

export function randomSequence(values: readonly number[], fallback = 0.5) {
  let index = 0;
  return jest.spyOn(Math, "random").mockImplementation(() => {
    const value = values[index];
    index += 1;
    return value ?? fallback;
  });
}
