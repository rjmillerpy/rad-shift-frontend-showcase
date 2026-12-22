/**
 * Composition tests use jest-canvas-mock to inspect drawing operations,
 * including the transforms that mirror the two independently styled halves.
 * The creator supplies its centre guide through CSS so the shared player
 * texture remains free of editing guides.
 */
import { composeAvatarToCanvas } from "@/app/amble/character/composeAvatar";
import {
  CLOTHING_COLORS,
  CLOTHING_IDS,
  GENDER_IDS,
  HAIRSTYLE_COLORS,
  HAIRSTYLE_IDS,
  SKIN_TONE_COLORS,
  SKIN_TONE_IDS,
} from "@/app/amble/character/constants";
import type { Avatar, AvatarHalf } from "@/app/amble/data/schema";

function makeCanvas(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 160;
  c.height = 200;
  return c;
}

const DEFAULT_HALF: AvatarHalf = {
  gender: "boy", skin_tone: "peach", hairstyle: "short", clothing: "hoodie",
};

const DEFAULT_AVATAR: Avatar = { left: DEFAULT_HALF, right: DEFAULT_HALF };

type CanvasEvent = {
  type: string;
  transform: number[];
  props: {
    x?: number;
    width?: number;
    value?: string;
  };
};

function canvasEvents(canvas: HTMLCanvasElement): CanvasEvent[] {
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D & {
    __getEvents: () => CanvasEvent[];
  };
  return ctx.__getEvents();
}

describe("composeAvatarToCanvas", () => {
  it("returns without throwing when the canvas cannot provide a 2D context", () => {
    const c = document.createElement("canvas");
    jest.spyOn(c, "getContext").mockReturnValueOnce(null);
    expect(() => composeAvatarToCanvas(c, DEFAULT_AVATAR)).not.toThrow();
  });

  it("clears the canvas before drawing", () => {
    const c = makeCanvas();
    composeAvatarToCanvas(c, DEFAULT_AVATAR);
    const events = canvasEvents(c);
    const firstClear = events.findIndex((e) => e.type === "clearRect");
    expect(firstClear).toBe(0);
  });

  it("draws independently styled halves on opposite sides of the centre", () => {
    const c = makeCanvas();
    composeAvatarToCanvas(c, {
      left: DEFAULT_HALF,
      right: {
        gender: "girl",
        skin_tone: "umber",
        hairstyle: "long",
        clothing: "dress",
      },
    });

    const middle = c.width / 2;
    const left: string[] = [];
    const right: string[] = [];
    let color = "";

    for (const event of canvasEvents(c)) {
      if (event.type === "fillStyle") {
        color = String(event.props.value).toLowerCase();
        continue;
      }
      if (event.type !== "fillRect") continue;

      const [scaleX, , , , translateX] = event.transform;
      const x = event.props.x!;
      const width = event.props.width!;
      const start = translateX + scaleX * x;
      const end = translateX + scaleX * (x + width);
      const minX = Math.min(start, end);
      const maxX = Math.max(start, end);

      expect(minX).toBeGreaterThanOrEqual(0);
      expect(maxX).toBeLessThanOrEqual(c.width);
      expect(maxX).toBeGreaterThan(minX);

      if (maxX <= middle) {
        left.push(color);
      } else {
        expect(minX).toBeGreaterThanOrEqual(middle);
        right.push(color);
      }
    }

    expect(left.length).toBeGreaterThan(6);
    expect(right.length).toBeGreaterThan(6);
    expect(left).toEqual(expect.arrayContaining([
      SKIN_TONE_COLORS.peach,
      CLOTHING_COLORS.hoodie,
      HAIRSTYLE_COLORS.short,
    ]));
    expect(right).toEqual(expect.arrayContaining([
      SKIN_TONE_COLORS.umber,
      CLOTHING_COLORS.dress,
      HAIRSTYLE_COLORS.long,
    ]));
    expect(left).not.toContain(HAIRSTYLE_COLORS.long);
    expect(right).not.toContain(HAIRSTYLE_COLORS.short);
  });

  it("keeps the creator mirror guide out of the shared avatar texture", () => {
    const c = makeCanvas();
    composeAvatarToCanvas(c, DEFAULT_AVATAR);
    const events = canvasEvents(c);

    expect(events.some((e) => e.type === "fillRect")).toBe(true);
    expect(events.filter((e) => e.type === "stroke")).toHaveLength(0);
    expect(events[events.length - 1].type).toBe("restore");
    expect(events.filter((e) => e.type === "restore")).toHaveLength(
      events.filter((e) => e.type === "save").length,
    );
  });
});

// CHAR-07 matrix — every attribute combination must render without throwing.
// 2 genders × 5 skin × 5 hair × 5 clothing = 250 combinations per half.
const HALF_COMBINATIONS: AvatarHalf[] = GENDER_IDS.flatMap((gender) =>
  SKIN_TONE_IDS.flatMap((skin_tone) =>
    HAIRSTYLE_IDS.flatMap((hairstyle) =>
      CLOTHING_IDS.map((clothing) => ({ gender, skin_tone, hairstyle, clothing })),
    ),
  ),
);

describe("CHAR-07 — every attribute combination renders without visual breakage", () => {
  it("has the expected 250 combinations", () => {
    expect(HALF_COMBINATIONS).toHaveLength(
      GENDER_IDS.length * SKIN_TONE_IDS.length * HAIRSTYLE_IDS.length * CLOTHING_IDS.length,
    );
  });

  it("renders every combination without throwing", () => {
    const canvas = makeCanvas();
    for (const half of HALF_COMBINATIONS) {
      expect(() =>
        composeAvatarToCanvas(canvas, { left: half, right: DEFAULT_HALF }),
      ).not.toThrow();
      expect(() =>
        composeAvatarToCanvas(canvas, { left: DEFAULT_HALF, right: half }),
      ).not.toThrow();
    }
  });
});
