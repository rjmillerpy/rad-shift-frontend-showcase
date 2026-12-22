import * as Phaser from "phaser";
import { EventEmitter } from "events";

/**
 * Both scene harnesses retain their own recording contexts and texture
 * stores. Add only the canvas and frame methods used by avatar rendering.
 */
export function avatarSheetTexture<T extends object>(
  source: HTMLCanvasElement,
  context: T,
) {
  Object.assign(source, {
    getContext: jest.fn((kind: string) =>
      kind === "2d" ? context : null,
    ),
  });

  for (const method of [
    "save",
    "restore",
    "translate",
    "scale",
    "rotate",
    "transform",
    "setTransform",
    "resetTransform",
    "clearRect",
    "fillRect",
    "strokeRect",
    "drawImage",
    "beginPath",
    "closePath",
    "moveTo",
    "lineTo",
    "quadraticCurveTo",
    "bezierCurveTo",
    "arc",
    "ellipse",
    "rect",
    "clip",
    "fill",
    "stroke",
  ]) {
    if (typeof Reflect.get(context, method) !== "function") {
      Object.assign(context, { [method]: jest.fn() });
    }
  }

  return {
    add: jest.fn((
      name: string,
      sourceIndex: number,
      x: number,
      y: number,
      width: number,
      height: number,
    ) => ({
      name,
      sourceIndex,
      x,
      y,
      width,
      height,
    })),

    setSize: jest.fn((width: number, height: number) => {
      source.width = width;
      source.height = height;
    }),
  };
}

/**
 * Always give fake images their own initialized emitter.
 *
 * The outdoor harness assigns Phaser.GameObjects.Image.prototype for
 * instanceof checks without running Phaser's constructor. Its inherited
 * emitter methods therefore have no initialized listener storage.
 */
export function avatarSheetImage(frame?: string | number) {
  const events = new EventEmitter();

  return {
    frame,

    setFrame: jest.fn(function (
      this: { frame: string | number | undefined },
      next: string | number,
    ) {
      this.frame = next;
      return this;
    }),

    on: events.on.bind(events),
    once: events.once.bind(events),
    off: events.off.bind(events),
    emit: events.emit.bind(events),
    listenerCount: events.listenerCount.bind(events),
    removeAllListeners: events.removeAllListeners.bind(events),
  };
}

type SceneHarness = {
  scene: Phaser.Scene;
};

/**
 * Keep existing callers compatible. Frame support is installed by the
 * texture and image factories before the scene is booted.
 */
export function supportAvatarSheets(world: SceneHarness): void {
  supportPlayerWalkEvents(world);
}

/**
 * Supply event constants missing from older Phaser mocks.
 * Preserve the scene's existing event emitter and shutdown listeners.
 */
export function supportPlayerWalkEvents(world: SceneHarness): void {
  const events = world.scene.events;

  if (typeof events.on !== "function" || typeof events.off !== "function") {
    const emitter = new EventEmitter();

    if (typeof events.on !== "function") {
      Object.assign(events, {
        on: emitter.on.bind(emitter),
      });
    }

    if (typeof events.off !== "function") {
      Object.assign(events, {
        off: emitter.off.bind(emitter),
      });
    }
  }

  if (!Phaser.Scenes.Events.POST_UPDATE) {
    Object.assign(Phaser.Scenes.Events, {
      POST_UPDATE: "postupdate",
    });
  }

  if (!Phaser.GameObjects) {
    Object.assign(Phaser, {
      GameObjects: { Events: { DESTROY: "destroy" } },
    });
  } else if (!Phaser.GameObjects.Events) {
    Object.assign(Phaser.GameObjects, {
      Events: { DESTROY: "destroy" },
    });
  } else if (!Phaser.GameObjects.Events.DESTROY) {
    Object.assign(Phaser.GameObjects.Events, {
      DESTROY: "destroy",
    });
  }
}

/** Verify all sixteen frame rectangles, including their string keys. */
export function expectAvatarSheetFrames(texture: object): void {
  const add = Reflect.get(texture, "add");

  expect(add).toHaveBeenCalledTimes(16);

  for (let frame = 0; frame < 16; frame += 1) {
    expect(add).toHaveBeenNthCalledWith(
      frame + 1,
      String(frame),
      0,
      frame * 32,
      0,
      32,
      40,
    );
  }
}
