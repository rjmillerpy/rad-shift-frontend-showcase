import type { AvatarHalf } from "../data/schema";

export const GENDER_IDS = ["boy", "girl"] as const;
export type GenderId = (typeof GENDER_IDS)[number];

export const SKIN_TONE_IDS = [
  "porcelain", "peach", "olive", "copper", "umber",
] as const;
export type SkinToneId = (typeof SKIN_TONE_IDS)[number];

export const SKIN_TONE_COLORS: Record<SkinToneId, string> = {
  porcelain: "#f8e0c8",
  peach: "#f5c6a0",
  olive: "#c88d5a",
  copper: "#96603a",
  umber: "#5a3a26",
};

export const HAIRSTYLE_IDS = [
  "short", "long", "curly", "buzz", "ponytail",
  "afro", "bob", "mohawk", "braids", "bun", "bald",
] as const;
export type HairstyleId = (typeof HAIRSTYLE_IDS)[number];

// Preserve the original five defaults for saved avatars without hair_color.
export const HAIRSTYLE_COLORS: Record<HairstyleId, string> = {
  short: "#3a2418",
  long: "#c17a2d",
  curly: "#1c1c1c",
  buzz: "#867258",
  ponytail: "#d4a017",
  afro: "#271e20",
  bob: "#593529",
  mohawk: "#7748a8",
  braids: "#34251f",
  bun: "#674331",
  bald: "#3a2418",
};

export const HAIR_COLOR_IDS = [
  "black", "brown", "chestnut", "blonde", "ginger",
  "silver", "pink", "blue", "purple", "teal",
] as const;
export type HairColorId = (typeof HAIR_COLOR_IDS)[number];

export const HAIR_COLORS: Record<HairColorId, string> = {
  black: "#1c1c1c",
  brown: "#3a2418",
  chestnut: "#82472d",
  blonde: "#e5bd69",
  ginger: "#c45b2d",
  silver: "#c6c8d4",
  pink: "#e276a7",
  blue: "#4279c7",
  purple: "#8853b6",
  teal: "#258e88",
};

export const CLOTHING_IDS = [
  "hoodie", "tee", "dress", "overalls", "jacket",
  "sweater", "button_up", "skirt", "tracksuit",
] as const;
export type ClothingId = (typeof CLOTHING_IDS)[number];

export const CLOTHING_COLORS: Record<ClothingId, string> = {
  hoodie: "#3d5a80",
  tee: "#f9c74f",
  dress: "#e76f51",
  overalls: "#2a9d8f",
  jacket: "#6a4c93",
  sweater: "#ad5267",
  button_up: "#789eb9",
  skirt: "#8d557d",
  tracksuit: "#397969",
};

export const CLOTHING_COLOR_IDS = [
  "navy", "blue", "teal", "green", "yellow", "orange",
  "red", "pink", "purple", "cream", "charcoal", "white",
] as const;
export type ClothingColorId = (typeof CLOTHING_COLOR_IDS)[number];

export const CLOTHING_COLOR_PALETTE: Record<ClothingColorId, string> = {
  navy: "#3d5a80",
  blue: "#4285d4",
  teal: "#2a9d8f",
  green: "#518557",
  yellow: "#f9c74f",
  orange: "#e8863d",
  red: "#c84c50",
  pink: "#e88eae",
  purple: "#6a4c93",
  cream: "#ead9b9",
  charcoal: "#414451",
  white: "#f5f4ed",
};

export const EYE_COLOR_IDS = [
  "brown", "blue", "green", "hazel", "gray", "violet",
] as const;
export type EyeColorId = (typeof EYE_COLOR_IDS)[number];

export const EYE_COLORS: Record<EyeColorId, string> = {
  brown: "#79472d",
  blue: "#3678b4",
  green: "#39835c",
  hazel: "#9b773c",
  gray: "#768596",
  violet: "#8556ad",
};

export const ACCESSORY_IDS = [
  "none", "glasses", "sunglasses", "cap", "beanie",
  "headphones", "earrings", "scarf", "bow",
] as const;
export type AccessoryId = (typeof ACCESSORY_IDS)[number];

export const FACIAL_HAIR_IDS = [
  "none", "stubble", "mustache", "beard",
] as const;
export type FacialHairId = (typeof FACIAL_HAIR_IDS)[number];

export const PREVIEW_WIDTH_PX = 160;
export const PREVIEW_HEIGHT_PX = 200;

export const AVATAR_FRAME_WIDTH = 32;
export const AVATAR_FRAME_HEIGHT = 40;
export const FRAMES_PER_DIRECTION = 4;
export const AVATAR_DIRECTIONS = [
  "south", "west", "east", "north",
] as const;

export type AvatarFacing = (typeof AVATAR_DIRECTIONS)[number];

export const AVATAR_FRAME_COUNT =
  AVATAR_DIRECTIONS.length * FRAMES_PER_DIRECTION;

export const AVATAR_SHEET_WIDTH =
  AVATAR_FRAME_WIDTH * AVATAR_FRAME_COUNT;

export const ATTRIBUTE_GROUP_LABELS = {
  gender: "Gender",
  skin_tone: "Skin",
  hairstyle: "Hair",
  clothing: "Clothing",
  hair_color: "hair color",
  clothing_color: "clothing color",
  eye_color: "eye color",
  accessory: "accessory",
  facial_hair: "facial hair",
} as const;

export const DEFAULT_HALF: AvatarHalf = {
  gender: "boy",
  skin_tone: "peach",
  hairstyle: "short",
  clothing: "hoodie",
};

function pick<T>(values: readonly T[]): T {
  return values[Math.floor(Math.random() * values.length)];
}

export function randomAvatarHalf(): AvatarHalf {
  return {
    gender: pick(GENDER_IDS),
    skin_tone: pick(SKIN_TONE_IDS),
    hairstyle: pick(HAIRSTYLE_IDS),
    clothing: pick(CLOTHING_IDS),
    hair_color: pick(HAIR_COLOR_IDS),
    clothing_color: pick(CLOTHING_COLOR_IDS),
    eye_color: pick(EYE_COLOR_IDS),
    accessory: pick(ACCESSORY_IDS),
    facial_hair: pick(FACIAL_HAIR_IDS),
  };
}
