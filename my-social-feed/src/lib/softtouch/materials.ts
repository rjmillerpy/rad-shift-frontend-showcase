export const FAMILIES = {
  soft: "Soft",
  glass: "Glass & glaze",
  metal: "Metal & wood",
  stone: "Stone",
  woven: "Paper & fibre",
} as const;

export type MaterialFamily = keyof typeof FAMILIES;

export const MATERIALS = [
  { id: "rubber", name: "Soft rubber", family: "soft" },
  { id: "felt", name: "Wool felt", family: "soft" },
  { id: "leather", name: "Leather", family: "soft" },
  { id: "glass", name: "Frosted glass", family: "glass" },
  { id: "ceramic", name: "Glazed ceramic", family: "glass" },
  { id: "walnut", name: "Walnut", family: "metal" },
  { id: "marble", name: "Marble", family: "stone" },
  { id: "paper", name: "Paper", family: "woven" },
  { id: "linen", name: "Linen bookcloth", family: "woven" },
  { id: "carbon", name: "Carbon fibre", family: "metal" },
  { id: "aluminium", name: "Aluminium", family: "metal" },
  { id: "obsidian", name: "Obsidian", family: "stone" },
] as const satisfies readonly {
  id: string;
  name: string;
  family: MaterialFamily;
}[];

export const THEMES = [
  {
    id: "white", name: "White & malachite",
    ground: "#ffffff", accent: "#064739", mood: "light",
  },
  {
    id: "plum", name: "Plum night",
    ground: "#211b29", accent: "#ffad90", mood: "dark",
  },
  {
    id: "graphite", name: "Graphite",
    ground: "#17191a", accent: "#82edc2", mood: "dark",
  },
  {
    id: "teal", name: "Midnight teal",
    ground: "#05242a", accent: "#87f5eb", mood: "dark",
  },
  {
    id: "oat", name: "Oat",
    ground: "#eee5d8", accent: "#82361d", mood: "light",
  },
  {
    id: "lilac", name: "Lilac haze",
    ground: "#ebe8fa", accent: "#512ba1", mood: "light",
  },
  {
    id: "tomato", name: "Tomato",
    ground: "#9e200b", accent: "#fff6bd", mood: "dark",
  },
] as const;

export type Material = (typeof MATERIALS)[number];
export type MaterialId = Material["id"];
export type Theme = (typeof THEMES)[number];
export type ThemeId = Theme["id"];
export type Mood = Theme["mood"];

export const DEFAULT_MATERIAL: MaterialId = "marble";
export const DEFAULT_THEME: ThemeId = "white";

export const STORAGE_KEYS = {
  material: "rs.material",
  theme: "rs.theme",
} as const;

export interface SoftTouchPreferences {
  material: MaterialId;
  theme: ThemeId;
}

export function resolveMaterial(value: unknown): MaterialId {
  return MATERIALS.find((item) => item.id === value)?.id ?? DEFAULT_MATERIAL;
}

export function resolveTheme(value: unknown): ThemeId {
  return THEMES.find((item) => item.id === value)?.id ?? DEFAULT_THEME;
}

export function getTheme(id: ThemeId): Theme {
  return THEMES.find((item) => item.id === id) ?? THEMES[0];
}

export function getMaterial(id: MaterialId): Material {
  return MATERIALS.find((item) => item.id === id) ?? MATERIALS[0];
}
