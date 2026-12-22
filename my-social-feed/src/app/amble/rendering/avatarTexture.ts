import * as Phaser from "phaser";
import {
  AVATAR_FRAME_COUNT,
  AVATAR_FRAME_HEIGHT,
  AVATAR_FRAME_WIDTH,
  AVATAR_SHEET_WIDTH,
} from "../character/constants";

export function supportsAvatarFrames(
  texture: Phaser.Textures.CanvasTexture,
): boolean {
  return typeof texture.add === "function";
}

export function createAvatarTexture(
  scene: Phaser.Scene,
  key: string,
): Phaser.Textures.CanvasTexture | null {
  const texture = scene.textures.createCanvas(
    key,
    AVATAR_SHEET_WIDTH,
    AVATAR_FRAME_HEIGHT,
  );

  if (!texture) return null;

  try {
    if (supportsAvatarFrames(texture)) {
      for (let frame = 0; frame < AVATAR_FRAME_COUNT; frame += 1) {
        texture.add(
          String(frame),
          0,
          frame * AVATAR_FRAME_WIDTH,
          0,
          AVATAR_FRAME_WIDTH,
          AVATAR_FRAME_HEIGHT,
        );
      }
    }

    texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    return texture;
  } catch (error) {
    scene.textures.remove(key);
    throw error;
  }
}

export function paintAvatarTexture(
  texture: Phaser.Textures.CanvasTexture,
  draw: (canvas: HTMLCanvasElement) => void,
): void {
  const canvas = texture.getSourceImage() as HTMLCanvasElement;
  draw(canvas);
  texture.refresh();
  texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
}
