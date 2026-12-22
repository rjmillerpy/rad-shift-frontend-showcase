import type { Avatar, AvatarHalf } from "../data/schema";
import {
  CLOTHING_COLORS,
  HAIRSTYLE_COLORS,
  SKIN_TONE_COLORS,
  type ClothingId,
  type HairstyleId,
  type SkinToneId,
} from "./constants";

export type Side = "left" | "right";

const OUTLINE = "#282739";
const TROUSERS = "#344259";
const SHOES = "#302b35";

function paletteColor<T extends string>(
  palette: Record<T, string>,
  value: string,
  fallback: T,
): string {
  return Object.prototype.hasOwnProperty.call(palette, value)
    ? palette[value as T]
    : palette[fallback];
}

/**
 * One 32 × 40 pixel silhouette. Each side uses coordinates measured
 * outward from the shared centre line.
 */
export function composeAvatarToCanvas(
  canvas: HTMLCanvasElement,
  avatar: Avatar,
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.scale(canvas.width / 32, canvas.height / 40);
  ctx.translate(16, 0);

  drawHalf(ctx, avatar.left, "left");
  drawHalf(ctx, avatar.right, "right");

  ctx.restore();
}

function drawHalf(
  ctx: CanvasRenderingContext2D,
  half: AvatarHalf,
  side: Side,
): void {
  ctx.save();
  if (side === "left") ctx.scale(-1, 1);

  const skin = paletteColor<SkinToneId>(
    SKIN_TONE_COLORS, half.skin_tone, "peach",
  );
  const hair = paletteColor<HairstyleId>(
    HAIRSTYLE_COLORS, half.hairstyle, "short",
  );
  const cloth = paletteColor<ClothingId>(
    CLOTHING_COLORS, half.clothing, "hoodie",
  );

  const box = (
    x: number,
    y: number,
    width: number,
    height: number,
    color: string,
  ) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
  };

  const shoulder = half.gender === "girl" ? 7 : 8;

  // Legs, shoes and the shared waist.
  box(0, 26, 7, 5, OUTLINE);
  box(1, 29, 6, 8, OUTLINE);
  box(2, 29, 4, 7, TROUSERS);
  box(0, 27, 6, 3, TROUSERS);
  box(1, 35, 7, 3, SHOES);
  box(2, 35, 4, 1, "#77778a");

  // Arms and coat silhouette.
  box(0, 18, shoulder, 11, OUTLINE);
  box(shoulder - 1, 20, 4, 9, OUTLINE);
  box(shoulder, 21, 2, 6, cloth);
  box(shoulder, 27, 2, 2, skin);
  box(0, 19, shoulder - 1, 9, cloth);
  box(0, 17, 3, 4, skin);

  if (half.clothing === "dress") {
    box(0, 26, 8, 5, OUTLINE);
    box(0, 26, 7, 4, cloth);
    box(0, 24, 6, 1, "#ffb59d");
  } else if (half.clothing === "overalls") {
    box(0, 19, shoulder - 1, 6, "#f5dfae");
    box(3, 19, 2, 7, cloth);
    box(0, 23, 6, 5, cloth);
    box(3, 23, 1, 1, "#ffdc72");
  } else if (half.clothing === "jacket") {
    box(0, 20, 2, 8, "#f7efdd");
    box(2, 20, 2, 3, "#432c67");
    box(3, 25, 2, 1, "#e7c675");
  } else if (half.clothing === "tee") {
    box(shoulder, 24, 2, 5, skin);
    box(0, 20, 3, 1, "#fff0b6");
  } else {
    box(0, 19, 5, 2, "#273d61");
    box(2, 21, 1, 3, "#e7e1d1");
    box(0, 25, 4, 1, "#2c466b");
  }

  // Head and ears meet at the centre without a gap.
  box(0, 4, 7, 14, OUTLINE);
  box(0, 6, 8, 10, OUTLINE);
  box(0, 6, 7, 10, skin);
  box(0, 15, 6, 2, skin);
  box(7, 11, 2, 4, OUTLINE);
  box(7, 12, 1, 2, skin);

  // Pixel features.
  box(3, 10, 2, 3, OUTLINE);
  box(3, 10, 1, 1, "#ffffff");
  box(0, 14, 2, 1, "#8b4d43");

  const buzz = half.hairstyle === "buzz";
  box(0, buzz ? 4 : 2, 6, buzz ? 3 : 6, OUTLINE);
  box(5, buzz ? 5 : 4, 3, 5, OUTLINE);
  box(0, buzz ? 5 : 3, 6, buzz ? 2 : 4, hair);
  box(5, buzz ? 6 : 5, 2, 4, hair);

  switch (half.hairstyle) {
    case "long":
      box(7, 6, 3, 15, OUTLINE);
      box(7, 7, 2, 13, hair);
      box(5, 6, 2, 5, hair);
      break;
    case "curly":
      box(1, 1, 4, 5, hair);
      box(5, 2, 4, 5, hair);
      box(7, 5, 3, 5, hair);
      box(2, 6, 2, 2, hair);
      break;
    case "ponytail":
      box(7, 5, 5, 5, OUTLINE);
      box(9, 8, 4, 8, OUTLINE);
      box(8, 6, 3, 3, hair);
      box(10, 8, 2, 7, hair);
      box(7, 6, 2, 2, "#db695f");
      break;
    case "buzz":
      box(6, 7, 1, 3, hair);
      break;
    default:
      box(0, 6, 3, 2, hair);
      box(5, 7, 2, 3, hair);
  }

  ctx.restore();
}
