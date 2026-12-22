import type { Avatar, AvatarHalf } from "../data/schema";
import {
  AVATAR_DIRECTIONS,
  AVATAR_FRAME_HEIGHT,
  AVATAR_FRAME_WIDTH,
  AVATAR_SHEET_WIDTH,
  CLOTHING_COLORS,
  CLOTHING_COLOR_PALETTE,
  EYE_COLORS,
  FRAMES_PER_DIRECTION,
  HAIR_COLORS,
  HAIRSTYLE_COLORS,
  SKIN_TONE_COLORS,
  DEFAULT_HALF,
  type AvatarFacing,
} from "./constants";

export type Side = "left" | "right";

const OUTLINE = "#282739";
const TROUSERS = "#344259";
const SHOES = "#302b35";
const GOLD = "#ffcf63";
const RED = "#c84957";
const CREAM = "#f7efdd";

type Box = (
  x: number,
  y: number,
  width: number,
  height: number,
  color: string,
) => void;

type Colors = {
  skin: string;
  hair: string;
  cloth: string;
  eyes: string;
};

function paletteColor(
  palette: Readonly<Record<string, string>>,
  value: string | undefined,
  fallback: string,
): string {
  return value !== undefined &&
    Object.prototype.hasOwnProperty.call(palette, value)
    ? palette[value]
    : fallback;
}

function colorsFor(half: AvatarHalf): Colors {
  const defaultHair = paletteColor(
    HAIRSTYLE_COLORS, half.hairstyle, HAIRSTYLE_COLORS.short,
  );
  const defaultCloth = paletteColor(
    CLOTHING_COLORS, half.clothing, CLOTHING_COLORS.hoodie,
  );

  return {
    skin: paletteColor(
      SKIN_TONE_COLORS, half.skin_tone, SKIN_TONE_COLORS.peach,
    ),
    hair: paletteColor(HAIR_COLORS, half.hair_color, defaultHair),
    cloth: paletteColor(
      CLOTHING_COLOR_PALETTE, half.clothing_color, defaultCloth,
    ),
    eyes: paletteColor(EYE_COLORS, half.eye_color, OUTLINE),
  };
}

function makeBox(ctx: CanvasRenderingContext2D): Box {
  return (x, y, width, height, color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
  };
}

/** The preview and sheet frame zero share the original south idle pose. */
export function composeAvatarToCanvas(
  canvas: HTMLCanvasElement,
  avatar: Avatar,
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.scale(
    canvas.width / AVATAR_FRAME_WIDTH,
    canvas.height / AVATAR_FRAME_HEIGHT,
  );
  drawFrame(ctx, avatar, "south", 0);
  ctx.restore();
}

/** Native-resolution head shared by the picker and the south-facing sprite. */
export function composeHeadToCanvas(
  canvas: HTMLCanvasElement,
  half: AvatarHalf,
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(13, 0);
  const colors = colorsFor(half);
  const box = makeBox(ctx);
  drawHeadHalf(box, half, colors, false, false, false);
  ctx.scale(-1, 1);
  drawHeadHalf(box, half, colors, false, false, false);
  ctx.restore();
}

export function composeAvatarSheetToCanvas(
  canvas: HTMLCanvasElement,
  avatar: Avatar,
): void {
  composeSheet(canvas, avatar);
}

/**
 * Use the resident artist's seeded colors while sharing the player's
 * silhouette, directional poses and walking geometry.
 */
export function composeResidentSheetToCanvas(
  canvas: HTMLCanvasElement,
  seed: number,
): void {
  const coats = ["#bc5e50", "#825d94", "#397969", "#ad783c", "#476a92"];
  const skins = ["#f5c6a0", "#c88d5a", "#96603a", "#f8e0c8", "#75452d"];
  const hairs = ["#493429", "#312d32", "#815539", "#58463e"];

  const colors: Colors = {
    skin: skins[Math.floor(seed / 3) % skins.length],
    hair: hairs[Math.floor(seed / 7) % hairs.length],
    cloth: coats[seed % coats.length],
    eyes: OUTLINE,
  };

  const half: AvatarHalf = {
    ...DEFAULT_HALF,
    hairstyle: seed % 3 === 0 ? "curly" : "short",
    clothing: "button_up",
  };

  composeSheet(canvas, { left: half, right: half }, colors);
}

function composeSheet(
  canvas: HTMLCanvasElement,
  avatar: Avatar,
  residentColors?: Colors,
): void {
  if (canvas.width !== AVATAR_SHEET_WIDTH) canvas.width = AVATAR_SHEET_WIDTH;
  if (canvas.height !== AVATAR_FRAME_HEIGHT) canvas.height = AVATAR_FRAME_HEIGHT;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  AVATAR_DIRECTIONS.forEach((facing, directionIndex) => {
    for (let pose = 0; pose < FRAMES_PER_DIRECTION; pose += 1) {
      const index = directionIndex * FRAMES_PER_DIRECTION + pose;
      ctx.save();
      ctx.translate(index * AVATAR_FRAME_WIDTH, 0);
      drawFrame(ctx, avatar, facing, pose, residentColors);
      ctx.restore();
    }
  });

  ctx.restore();
}

function drawFrame(
  ctx: CanvasRenderingContext2D,
  avatar: Avatar,
  facing: AvatarFacing,
  pose: number,
  residentColors?: Colors,
): void {
  ctx.save();
  ctx.translate(16, 0);

  if (residentColors) {
    const box = makeBox(ctx);
    box(-9, 37, 18, 2, "rgba(40,39,57,0.2)");
  }

  if (facing === "east" || facing === "west") {
    if (facing === "west") ctx.scale(-1, 1);
    const near = facing === "east" ? avatar.right : avatar.left;
    const far = facing === "east" ? avatar.left : avatar.right;
    drawProfile(ctx, near, far, pose, residentColors);
  } else {
    drawHalf(ctx, avatar.left, "left", facing, pose, residentColors);
    drawHalf(ctx, avatar.right, "right", facing, pose, residentColors);
  }
  ctx.restore();
}

/** Draw facing east in local coordinates. West mirrors the complete pose. */
function drawProfile(
  ctx: CanvasRenderingContext2D,
  near: AvatarHalf,
  far: AvatarHalf,
  pose: number,
  override?: Colors,
): void {
  const box = makeBox(ctx);
  const colors = override ?? colorsFor(near);
  const farColors = override ?? colorsFor(far);
  const { skin, cloth } = colors;
  const stride = pose === 1 ? 1 : pose === 3 ? -1 : 0;
  const passing = pose === 2;
  const bob = passing ? -1 : 0;

  function leg(direction: number, behind: boolean) {
    const half = behind ? far : near;
    const palette = behind ? farColors : colors;
    const tracksuit = half.clothing === "tracksuit";
    const pants = tracksuit ? palette.cloth : TROUSERS;
    const hip = behind ? 0 : -2;
    const knee = direction * 3 + (passing && behind ? 2 : 0);
    const ankle = direction * 6 + (passing && behind ? -2 : 0);
    const lift = direction < 0 || (passing && behind) ? 2 : 0;
    const footY = 35 - lift;

    // Overlapping stair steps keep the thigh connected to the moving foot.
    box(hip - 2, 27, 6, 5, OUTLINE);
    box(hip - 1, 28, 4, 3, pants);
    for (let i = 0; i < 3; i += 1) {
      const x = Math.round(hip + (knee - hip) * (i + 1) / 3);
      box(x - 2, 29 + i, 5, 3, OUTLINE);
      box(x - 1, 29 + i, 3, 2, pants);
    }
    for (let i = 0; i < 3; i += 1) {
      const x = Math.round(knee + (ankle - knee) * (i + 1) / 3);
      const y = 31 + i - Math.round(lift * i / 2);
      box(x - 2, y, 5, 3, OUTLINE);
      box(x - 1, y, 3, 2, pants);
      if (tracksuit) box(x - 1, y, 1, 2, CREAM);
    }
    box(ankle - 2, footY, 7, 3, SHOES);
    box(ankle + 2, footY + 1, 4, 2, SHOES);
    box(ankle - 1, footY, 4, 1, "#77778a");
  }

  function arm(direction: number, behind: boolean) {
    const half = behind ? far : near;
    const palette = behind ? farColors : colors;
    const sleeve = half.clothing === "overalls" ? "#f5dfae"
      : half.clothing === "skirt" ? CREAM : palette.cloth;
    const shoulder = behind ? 1 : -2;
    const reach = direction * 6;
    const handY = direction === 0 ? 27 : 25;

    for (let i = 0; i < 4; i += 1) {
      const x = shoulder + Math.round(reach * i / 4);
      const y = 20 + Math.round((handY - 21) * i / 4);
      box(x - 1, y, 5, 4, OUTLINE);
      box(x, y + 1, 3, 3,
        half.clothing === "tee" && i >= 2 ? palette.skin : sleeve);
      if (half.clothing === "tracksuit") box(x, y + 1, 1, 2, CREAM);
    }
    const handX = shoulder + reach;
    box(handX - 1, handY - 1, 4, 4, OUTLINE);
    box(handX, handY, 2, 2, palette.skin);
    if (half.clothing === "sweater") box(handX, handY - 1, 2, 1, CREAM);
  }

  leg(-stride, true);
  leg(stride, false);
  ctx.save();
  ctx.translate(0, bob);
  arm(stride, true);

  // Narrow shoulder and chest, with garment details along the leading edge.
  const front = near.gender === "girl" ? 4 : 5;
  box(-5, 18, front + 6, 11, OUTLINE);
  box(-4, 19, front + 4, 9, cloth);
  box(-2, 16, 5, 4, skin);
  switch (near.clothing) {
    case "dress":
    case "skirt":
      if (near.clothing === "skirt") box(-4, 19, front + 4, 6, CREAM);
      box(-5, 25, 11, 4, OUTLINE);
      box(-6, 28, 13, 4, OUTLINE);
      box(-4, 26, 9, 3, cloth);
      box(-5, 28, 11, 3, cloth);
      if (near.clothing === "dress") box(-4, 24, 9, 1, "#ffb59d");
      else box(3, 28, 1, 3, OUTLINE);
      break;
    case "overalls":
      box(-4, 19, front + 4, 5, "#f5dfae");
      box(1, 19, 2, 6, cloth);
      box(1, 23, 1, 1, GOLD);
      break;
    case "jacket":
      box(front - 2, 20, 2, 8, CREAM);
      box(front - 3, 20, 2, 3, "#432c67");
      break;
    case "tee":
      box(1, 20, 3, 1, "#fff0b6");
      break;
    case "sweater":
      box(-4, 24, front + 4, 2, CREAM);
      box(-4, 27, front + 4, 1, OUTLINE);
      break;
    case "button_up":
      box(1, 19, 3, 2, CREAM);
      box(front - 1, 21, 1, 7, OUTLINE);
      box(front - 2, 23, 1, 1, GOLD);
      box(front - 2, 26, 1, 1, GOLD);
      break;
    case "tracksuit":
      box(front - 1, 20, 1, 8, CREAM);
      break;
    default:
      box(-7, 17, 6, 6, OUTLINE);
      box(-6, 18, 5, 4, cloth);
      box(front - 2, 20, 1, 4, CREAM);
  }

  arm(-stride, false);
  ctx.save();
  ctx.scale(-1, 1);
  drawHeadHalf(box, near, colors, false, true, false);
  ctx.restore();
  drawHeadHalf(box, near, colors, false, true, true);
  ctx.restore();
}

function drawHalf(
  ctx: CanvasRenderingContext2D,
  half: AvatarHalf,
  side: Side,
  facing: AvatarFacing,
  pose: number,
  override?: Colors,
): void {
  ctx.save();
  if (side === "left") ctx.scale(-1, 1);

  const colors = override ?? colorsFor(half);
  const { skin, cloth } = colors;
  const box = makeBox(ctx);
  const shoulder = half.gender === "girl" ? 7 : 8;
  const back = facing === "north";

  const stride = pose === 1 ? 1 : pose === 3 ? -1 : 0;
  const step = stride * (side === "left" ? 1 : -1);
  const bob = pose === 2 ? -1 : 0;
  const footX = 1;
  const footY = 35 + (step < 0 ? -2 : step > 0 ? 1 : 0);
  const armLift = step > 0 ? -2 : step < 0 ? 1 : 0;

  // Legs remain anchored while the torso rises on the passing pose.
  box(0, 26, 7, 5, OUTLINE);
  box(1, 29, 6, 8 + Math.min(0, footY - 35), OUTLINE);
  box(2, 29, 4, 7 + Math.min(0, footY - 35), TROUSERS);
  box(0, 27, 6, 3, TROUSERS);

  box(footX, footY, 7, 3, SHOES);
  box(footX + 1, footY, 4, 1, "#77778a");

  ctx.save();
  if (bob) ctx.translate(0, bob);

  const armX = shoulder - 1;

  box(0, 18, shoulder, 11, OUTLINE);
  box(armX, 20, 4, 9 + armLift, OUTLINE);
  box(armX + 1, 21, 2, 6 + armLift, cloth);
  box(armX + 1, 27 + armLift, 2, 2, skin);
  box(0, 19, shoulder - 1, 9, cloth);
  box(0, 17, 3, 4, skin);

  switch (half.clothing) {
    case "dress":
      box(0, 26, 8, 5, OUTLINE);
      box(0, 26, 7, 4, cloth);
      box(0, 24, 6, 1, "#ffb59d");
      break;

    case "overalls":
      box(0, 19, shoulder - 1, 6, "#f5dfae");
      box(3, 19, 2, 7, cloth);
      box(0, 23, 6, 5, cloth);
      if (!back) box(3, 23, 1, 1, "#ffdc72");
      break;

    case "jacket":
      if (!back) {
        box(0, 20, 2, 8, CREAM);
        box(2, 20, 2, 3, "#432c67");
        box(3, 25, 2, 1, "#e7c675");
      }
      break;

    case "tee":
      box(armX + 1, 24, 2, 5 + armLift, skin);
      box(0, 20, 3, 1, "#fff0b6");
      break;

    case "sweater":
      box(0, 19, 4, 2, OUTLINE);
      box(0, 21, 4, 1, CREAM);
      box(0, 24, shoulder - 1, 2, CREAM);
      box(0, 27, shoulder - 1, 1, OUTLINE);
      box(armX + 1, 26 + armLift, 2, 1, CREAM);
      break;

    case "button_up":
      box(0, 19, 4, 2, CREAM);
      if (!back) {
        box(2, 21, 2, 2, CREAM);
        box(0, 21, 1, 7, OUTLINE);
        box(1, 23, 1, 1, GOLD);
        box(1, 26, 1, 1, GOLD);
      }
      break;

    case "skirt":
      box(0, 19, shoulder - 1, 6, CREAM);
      box(0, 25, 7, 3, OUTLINE);
      box(0, 26, 6, 2, cloth);
      box(0, 28, 8, 4, OUTLINE);
      box(0, 28, 7, 3, cloth);
      box(4, 28, 1, 3, OUTLINE);
      break;

    case "tracksuit":
      box(0, 20, 1, 8, CREAM);
      box(armX + 1, 21, 1, 6 + armLift, CREAM);
      box(2, 29, 4, 5, cloth);
      box(5, 29, 1, 5, CREAM);
      break;

    default:
      if (back) {
        box(0, 18, 6, 5, OUTLINE);
        box(0, 19, 5, 3, cloth);
      } else {
        box(0, 19, 5, 2, "#273d61");
        box(2, 21, 1, 3, "#e7e1d1");
        box(0, 25, 4, 1, "#2c466b");
      }
  }

  drawHeadHalf(box, half, colors, back, false, false);
  ctx.restore();
  ctx.restore();
}

function drawHeadHalf(
  box: Box,
  half: AvatarHalf,
  colors: Colors,
  back: boolean,
  profile: boolean,
  frontHalf: boolean,
): void {
  const { skin, hair, eyes } = colors;

  // Head and ears meet at the centre without a gap.
  box(0, 4, 7, 14, OUTLINE);
  box(0, 6, 8, 10, OUTLINE);
  box(0, 6, 7, 10, skin);
  box(0, 15, 6, 2, skin);
  if (!profile) {
    box(7, 11, 2, 4, OUTLINE);
    box(7, 12, 1, 2, skin);
  }

  const visibleFace = !back && (!profile || frontHalf);
  const eyeX = profile ? 4 : 3;

  if (visibleFace) {
    box(eyeX, 10, 2, 3, OUTLINE);
    if (eyes !== OUTLINE) box(eyeX, 11, 2, 2, eyes);
    box(eyeX, 10, 1, 1, "#ffffff");
    box(profile ? 4 : 0, 14, 2, 1, "#8b4d43");

    if (profile) {
      box(7, 11, 2, 3, OUTLINE);
      box(7, 11, 1, 2, skin);
    }
  }

  if (half.hairstyle !== "bald") {
    const buzz = half.hairstyle === "buzz";
    box(0, buzz ? 4 : 2, 6, buzz ? 3 : 6, OUTLINE);
    box(5, buzz ? 5 : 4, 3, 5, OUTLINE);
    box(0, buzz ? 5 : 3, 6, buzz ? 2 : 4, hair);
    box(5, buzz ? 6 : 5, 2, 4, hair);

    if (back || (profile && !frontHalf)) {
      box(0, 6, 7, buzz ? 5 : 9, hair);
      box(0, buzz ? 11 : 15, 5, 1, OUTLINE);
    }

    // Keep trailing hair behind the ear and leave the profile face clear.
    if (profile && frontHalf) {
      if (half.hairstyle === "mohawk") {
        box(0, 1, 3, 7, OUTLINE);
        box(0, 1, 2, 6, hair);
      } else if (half.hairstyle === "afro" || half.hairstyle === "curly") {
        box(0, 1, 6, 6, hair);
        box(5, 3, 3, 4, hair);
      }
    } else switch (half.hairstyle) {
      case "long":
        box(7, 6, 3, 15, OUTLINE);
        box(7, 7, 2, 13, hair);
        box(5, 6, 2, 5, hair);
        if (back) box(0, 8, 8, 12, hair);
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

      case "afro":
        box(0, 1, 8, 7, OUTLINE);
        box(7, 3, 4, 10, OUTLINE);
        box(0, 2, 8, 5, hair);
        box(6, 4, 4, 7, hair);
        box(2, 1, 4, 2, hair);
        box(8, 6, 3, 3, hair);
        break;

      case "bob":
        box(6, 5, 4, 12, OUTLINE);
        box(6, 6, 3, 10, hair);
        box(0, 6, 6, 2, hair);
        box(5, 15, 4, 2, hair);
        break;

      case "mohawk":
        box(0, 1, 3, 7, OUTLINE);
        box(0, 1, 2, 6, hair);
        box(3, 5, 3, 3, skin);
        box(5, 7, 2, 3, skin);
        if (back) box(0, 6, 2, 10, hair);
        break;

      case "braids":
        for (let i = 0; i < 5; i += 1) {
          const x = 7 + (i % 2);
          box(x, 6 + i * 3, 4, 4, OUTLINE);
          box(x + 1, 7 + i * 3, 2, 3, hair);
        }
        box(8, 20, 3, 2, GOLD);
        break;

      case "bun":
        box(1, 1, 5, 5, OUTLINE);
        box(1, 1, 4, 4, hair);
        box(2, 4, 4, 1, GOLD);
        box(5, 7, 2, 3, hair);
        break;

      default:
        box(0, 6, 3, 2, hair);
        box(5, 7, 2, 3, hair);
    }
  } else {
    box(0, 5, 6, 2, skin);
    box(1, 5, 3, 1, "#fff1d2");
  }

  if (profile && !frontHalf) {
    box(0, 10, 4, 5, OUTLINE);
    box(0, 11, 3, 3, skin);
  }
  if (visibleFace) drawFacialHair(box, half.facial_hair, hair, profile);
  drawAccessory(box, half.accessory, visibleFace, profile, frontHalf);
}

function drawFacialHair(
  box: Box,
  style: string | undefined,
  hair: string,
  profile: boolean,
): void {
  const x = profile ? 3 : 0;

  switch (style) {
    case "stubble":
      box(x, 16, 1, 1, hair);
      box(x + 2, 15, 1, 1, hair);
      box(5, 16, 1, 1, hair);
      box(4, 14, 1, 1, hair);
      break;

    case "mustache":
      box(x, 13, 3, 1, hair);
      box(x + 2, 14, 2, 1, hair);
      break;

    case "beard":
      box(0, 16, 6, 3, OUTLINE);
      box(0, 16, 5, 2, hair);
      box(4, 13, 2, 4, hair);
      box(x, 13, 3, 1, hair);
      box(0, 18, 3, 1, hair);
      break;
  }
}

function drawAccessory(
  box: Box,
  accessory: string | undefined,
  visibleFace: boolean,
  profile: boolean,
  frontHalf: boolean,
): void {
  switch (accessory) {
    case "glasses":
    case "sunglasses": {
      if (!visibleFace) break;
      const x = profile ? 3 : 2;
      box(0, 10, x, 1, OUTLINE);
      box(x, 9, 5, 1, OUTLINE);
      box(x, 13, 5, 1, OUTLINE);
      box(x, 10, 1, 3, OUTLINE);
      box(x + 4, 10, 1, 3, OUTLINE);
      if (accessory === "sunglasses") {
        box(x + 1, 10, 3, 3, "#27384d");
        box(x + 1, 10, 2, 1, "#91afc8");
      }
      break;
    }

    case "cap":
      box(0, 2, 7, 5, OUTLINE);
      box(0, 3, 6, 3, RED);
      box(0, 6, 8, 2, RED);
      if (visibleFace) box(4, 7, 6, 1, OUTLINE);
      break;

    case "beanie":
      box(0, 2, 7, 6, OUTLINE);
      box(0, 2, 6, 5, "#527c9d");
      box(0, 6, 8, 3, "#365978");
      box(0, 1, 2, 2, CREAM);
      break;

    case "headphones":
      box(0, 2, 7, 1, OUTLINE);
      if (profile) {
        if (!frontHalf) {
          box(1, 3, 2, 10, OUTLINE);
          box(0, 9, 5, 7, OUTLINE);
          box(1, 10, 3, 5, "#769ebf");
        }
      } else {
        box(6, 3, 2, 10, OUTLINE);
        box(7, 9, 4, 7, OUTLINE);
        box(8, 10, 2, 5, "#769ebf");
      }
      break;

    case "earrings": {
      if (profile && frontHalf) break;
      const x = profile ? 1 : 7;
      box(x, 14, 2, 3, GOLD);
      box(x, 14, 1, 1, CREAM);
      break;
    }

    case "scarf":
      box(0, 17, 7, 4, OUTLINE);
      box(0, 18, 6, 2, RED);
      box(4, 19, 3, 7, RED);
      box(4, 24, 3, 1, CREAM);
      break;

    case "bow":
      if (profile && frontHalf) break;
      box(4, 3, 6, 4, RED);
      box(5, 2, 2, 6, "#ea7386");
      box(7, 4, 2, 2, GOLD);
      break;
  }
}
