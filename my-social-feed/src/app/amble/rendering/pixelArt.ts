type Context = CanvasRenderingContext2D;

/** Shared materials for the town, its rooms and their furnishings. */
export const MATERIALS = {
  ink: "#262b3a",
  shadow: "#343449",
  cream: "#fff1ce",
  gold: "#f3c76f",
  coral: "#e9826b",
  mint: "#72c5ac",
  purple: "#a38abc",
  wood: "#a66749",
  woodLight: "#d79560",
  woodDark: "#674337",
  stone: "#ded0ad",
  stoneLight: "#f5e5c4",
  stoneDark: "#a4937e",
  brick: "#bf7056",
  brickDark: "#884c43",
  leaf: "#418663",
  leafLight: "#80b96d",
  leafDark: "#2c5c50",
  roof: "#506d79",
  roofLight: "#77949a",
  roofDark: "#374955",
  water: "#489eb9",
  waterDark: "#306d91",
  waterLight: "#9ce3e4",
  foam: "#effbea",
} as const;

// Only world chunks use a different number of source pixels per world
// unit. Standalone painters and the 32 × 40 resident sheets stay at 1:1.
const densities = new WeakMap<Context, number>();

export function setArtDensity(ctx: Context, density: number): void {
  densities.set(ctx, density);
}

export function artDensity(ctx: Context): number {
  return densities.get(ctx) ?? 1;
}

/**
 * Snap both edges independently so abutting fills share a boundary.
 * The caller translates the context in integer texture pixels.
 * A one-pixel detail occupies one logical art pixel at every density.
 */
export function pixelBox(
  ctx: Context,
  color: string,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const scale = artDensity(ctx);
  const left = Math.round(x * scale);
  const top = Math.round(y * scale);
  const right = Math.round((x + w) * scale);
  const bottom = Math.round((y + h) * scale);

  ctx.fillStyle = color;
  ctx.fillRect(
    left,
    top,
    Math.max(1, right - left),
    Math.max(1, bottom - top),
  );
}

/** Rasterise a stepped silhouette without Canvas path antialiasing. */
export function pixelOval(
  ctx: Context,
  color: string,
  x: number,
  y: number,
  radiusX: number,
  radiusY: number,
): void {
  const scale = artDensity(ctx);
  const cx = Math.round(x * scale);
  const cy = Math.round(y * scale);
  const rx = Math.max(1, Math.round(radiusX * scale));
  const ry = Math.max(1, Math.round(radiusY * scale));

  ctx.fillStyle = color;

  for (let row = -ry; row < ry; row += 1) {
    const t = (row + 0.5) / ry;
    const half = Math.max(1, Math.round(rx * Math.sqrt(1 - t * t)));
    ctx.fillRect(cx - half, cy + row, half * 2, 1);
  }
}

/** A one-logical-pixel outline around a rectangular prop. */
export function outlinedBox(
  ctx: Context,
  color: string,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  pixelBox(ctx, MATERIALS.ink, x, y, w, h);
  pixelBox(ctx, color, x + 1, y + 1, w - 2, h - 2);
}
