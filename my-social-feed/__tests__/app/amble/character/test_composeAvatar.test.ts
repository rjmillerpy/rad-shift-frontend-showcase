/**
 * Composition tests use jest-canvas-mock to inspect drawing operations,
 * including the transforms that mirror the two independently styled halves.
 */
import {
  composeAvatarToCanvas,
  composeAvatarSheetToCanvas,
  composeHeadToCanvas,
  composeResidentSheetToCanvas,
} from "@/app/amble/character/composeAvatar";
import {
  ACCESSORY_IDS,
  AVATAR_DIRECTIONS,
  AVATAR_FRAME_COUNT,
  AVATAR_FRAME_HEIGHT,
  AVATAR_FRAME_WIDTH,
  AVATAR_SHEET_WIDTH,
  CLOTHING_COLORS,
  CLOTHING_COLOR_PALETTE,
  CLOTHING_IDS,
  EYE_COLORS,
  FACIAL_HAIR_IDS,
  FRAMES_PER_DIRECTION,
  GENDER_IDS,
  HAIR_COLORS,
  HAIRSTYLE_COLORS,
  HAIRSTYLE_IDS,
  SKIN_TONE_COLORS,
  SKIN_TONE_IDS,
} from "@/app/amble/character/constants";
import {
  AvatarHalfSchema,
  AvatarSchema,
  type Avatar,
  type AvatarHalf,
} from "@/app/amble/data/schema";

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
    y?: number;
    width?: number;
    height?: number;
    value?: string;
  };
};

function canvasEvents(canvas: HTMLCanvasElement): CanvasEvent[] {
  const ctx = canvas.getContext("2d") as CanvasRenderingContext2D & {
    __getEvents: () => CanvasEvent[];
  };
  return ctx.__getEvents();
}

type DrawnRect = {
  x: number;
  y: number;
  width: number;
  height: number;
  color: string;
};

function drawnRects(canvas: HTMLCanvasElement): DrawnRect[] {
  const rects: DrawnRect[] = [];
  let color = "";

  for (const event of canvasEvents(canvas)) {
    if (event.type === "fillStyle") {
      color = String(event.props.value).toLowerCase();
      continue;
    }
    if (event.type !== "fillRect") continue;

    const [sx, , , sy, tx, ty] = event.transform;
    const { x = 0, y = 0, width = 0, height = 0 } = event.props;

    rects.push({
      x: Math.min(tx + sx * x, tx + sx * (x + width)),
      y: Math.min(ty + sy * y, ty + sy * (y + height)),
      width: Math.abs(sx * width),
      height: Math.abs(sy * height),
      color,
    });
  }

  return rects;
}

function drawAvatar(avatar: Avatar): DrawnRect[] {
  const canvas = makeCanvas();
  canvas.width = AVATAR_FRAME_WIDTH;
  canvas.height = AVATAR_FRAME_HEIGHT;
  composeAvatarToCanvas(canvas, avatar);
  return drawnRects(canvas);
}

function frameRects(rects: DrawnRect[], frame: number): DrawnRect[] {
  const start = frame * AVATAR_FRAME_WIDTH;
  return rects
    .filter((rect) => rect.x >= start && rect.x < start + AVATAR_FRAME_WIDTH)
    .map((rect) => ({ ...rect, x: rect.x - start }));
}

describe("composeHeadToCanvas", () => {
  function head(half: AvatarHalf) {
    const canvas = makeCanvas();
    canvas.width = canvas.height = 26;
    composeHeadToCanvas(canvas, half);
    return drawnRects(canvas);
  }

  it("distinguishes all silhouettes with identical hair and skin colors", () => {
    const previews = HAIRSTYLE_IDS.map((hairstyle) => {
      const rects = head({
        ...DEFAULT_HALF, hairstyle, hair_color: "pink", skin_tone: "copper",
      });
      const colors = rects.map((r) => r.color);
      expect(colors).toContain(SKIN_TONE_COLORS.copper);
      expect(colors).not.toContain(CLOTHING_COLORS.hoodie);
      if (hairstyle === "bald") {
        expect(colors).not.toContain(HAIR_COLORS.pink);
      } else {
        expect(colors).toContain(HAIR_COLORS.pink);
      }
      for (const r of rects) {
        expect(r.x).toBeGreaterThanOrEqual(0);
        expect(r.y).toBeGreaterThanOrEqual(0);
        expect(r.x + r.width).toBeLessThanOrEqual(26);
        expect(r.y + r.height).toBeLessThanOrEqual(26);
      }
      return JSON.stringify(rects);
    });
    expect(new Set(previews).size).toBe(HAIRSTYLE_IDS.length);
  });

  it("shares the south-facing head geometry and palette", () => {
    const half = {
      ...DEFAULT_HALF, hairstyle: "braids", hair_color: "blue",
      skin_tone: "umber", accessory: "glasses", facial_hair: "beard",
    };
    const avatar = drawAvatar({ left: half, right: half });
    for (const rect of head(half)) {
      expect(avatar).toContainEqual({ ...rect, x: rect.x + 3 });
    }
  });

  it("includes the full scarf in an accessory preview", () => {
    const rects = head({ ...DEFAULT_HALF, accessory: "scarf" });
    expect(Math.max(...rects.map((r) => r.y + r.height))).toBe(26);
  });
});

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

    for (const rect of drawnRects(c)) {
      expect(rect.x).toBeGreaterThanOrEqual(0);
      expect(rect.x + rect.width).toBeLessThanOrEqual(c.width);
      expect(rect.width).toBeGreaterThan(0);

      if (rect.x + rect.width <= middle) {
        left.push(rect.color);
      } else {
        expect(rect.x).toBeGreaterThanOrEqual(middle);
        right.push(rect.color);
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

  it("uses explicit colors independently of shape and side", () => {
    const rects = drawAvatar({
      left: {
        ...DEFAULT_HALF,
        hairstyle: "afro",
        clothing: "sweater",
        hair_color: "pink",
        clothing_color: "green",
        eye_color: "violet",
      },
      right: DEFAULT_HALF,
    });

    const left = rects.filter((r) => r.x < 16).map((r) => r.color);
    const right = rects.filter((r) => r.x >= 16).map((r) => r.color);

    expect(left).toEqual(expect.arrayContaining([
      HAIR_COLORS.pink,
      CLOTHING_COLOR_PALETTE.green,
      EYE_COLORS.violet,
    ]));

    expect(right).toContain(HAIRSTYLE_COLORS.short);
    expect(right).toContain(CLOTHING_COLORS.hoodie);
    expect(right).not.toContain(HAIR_COLORS.pink);
    expect(right).not.toContain(EYE_COLORS.violet);
  });

  it("preserves legacy drawing when optional styles are absent or none", () => {
    const legacy = drawAvatar(DEFAULT_AVATAR);
    const half = {
      ...DEFAULT_HALF,
      accessory: "none",
      facial_hair: "none",
    };
    expect(drawAvatar({ left: half, right: half })).toEqual(legacy);
  });

  it("falls back safely for unknown optional colors and styles", () => {
    const half = {
      ...DEFAULT_HALF,
      hair_color: "__proto__",
      clothing_color: "constructor",
      eye_color: "unknown",
      accessory: "future_accessory",
      facial_hair: "future_beard",
    };
    expect(drawAvatar({ left: half, right: half }))
      .toEqual(drawAvatar(DEFAULT_AVATAR));
  });

  it.each(ACCESSORY_IDS.filter((id) => id !== "none"))(
    "draws the %s accessory",
    (accessory) => {
      expect(drawAvatar({
        left: { ...DEFAULT_HALF, accessory },
        right: DEFAULT_HALF,
      })).not.toEqual(drawAvatar(DEFAULT_AVATAR));
    },
  );

  it.each(FACIAL_HAIR_IDS.filter((id) => id !== "none"))(
    "draws %s facial hair",
    (facial_hair) => {
      expect(drawAvatar({
        left: { ...DEFAULT_HALF, facial_hair },
        right: DEFAULT_HALF,
      })).not.toEqual(drawAvatar(DEFAULT_AVATAR));
    },
  );

  it("draws bald without the default hair fill", () => {
    const half = { ...DEFAULT_HALF, hairstyle: "bald" };
    expect(drawAvatar({ left: half, right: half }).map((r) => r.color))
      .not.toContain(HAIRSTYLE_COLORS.short);
  });

  it("keeps all five original style defaults", () => {
    expect(HAIRSTYLE_COLORS).toMatchObject({
      short: "#3a2418",
      long: "#c17a2d",
      curly: "#1c1c1c",
      buzz: "#867258",
      ponytail: "#d4a017",
    });
    expect(CLOTHING_COLORS).toMatchObject({
      hoodie: "#3d5a80",
      tee: "#f9c74f",
      dress: "#e76f51",
      overalls: "#2a9d8f",
      jacket: "#6a4c93",
    });
  });
});

const HALF_COMBINATIONS: AvatarHalf[] = GENDER_IDS.flatMap((gender) =>
  SKIN_TONE_IDS.flatMap((skin_tone) =>
    HAIRSTYLE_IDS.flatMap((hairstyle) =>
      CLOTHING_IDS.map((clothing) => ({ gender, skin_tone, hairstyle, clothing })),
    ),
  ),
);

describe("CHAR-07 — every base attribute combination renders", () => {
  it("covers the complete expanded combination matrix", () => {
    expect(HALF_COMBINATIONS).toHaveLength(
      GENDER_IDS.length * SKIN_TONE_IDS.length * HAIRSTYLE_IDS.length * CLOTHING_IDS.length,
    );
    expect(HALF_COMBINATIONS.length).toBeGreaterThan(250);
  });

  it("renders every combination without throwing", () => {
    const canvas = makeCanvas();
    const ctx = canvas.getContext("2d") as CanvasRenderingContext2D & {
      __clearEvents: () => void;
      __clearDrawCalls: () => void;
    };

    for (const half of HALF_COMBINATIONS) {
      composeAvatarToCanvas(canvas, { left: half, right: DEFAULT_HALF });
      composeAvatarToCanvas(canvas, { left: DEFAULT_HALF, right: half });
      ctx.__clearEvents();
      ctx.__clearDrawCalls();
    }
  }, 30000);
});

describe("avatar spritesheets", () => {
  it("draws sixteen adjacent frames with preview-compatible frame zero", () => {
    const canvas = makeCanvas();
    composeAvatarSheetToCanvas(canvas, DEFAULT_AVATAR);

    expect(canvas.width).toBe(512);
    expect(canvas.width).toBe(AVATAR_SHEET_WIDTH);
    expect(canvas.height).toBe(40);
    expect(AVATAR_FRAME_COUNT).toBe(16);

    const rects = drawnRects(canvas);
    expect(frameRects(rects, 0)).toEqual(drawAvatar(DEFAULT_AVATAR));

    for (let frame = 0; frame < AVATAR_FRAME_COUNT; frame += 1) {
      const operations = frameRects(rects, frame);
      expect(operations.length).toBeGreaterThan(20);

      for (const rect of operations) {
        expect(rect.x).toBeGreaterThanOrEqual(0);
        expect(rect.y).toBeGreaterThanOrEqual(0);
        expect(rect.x + rect.width).toBeLessThanOrEqual(32);
        expect(rect.y + rect.height).toBeLessThanOrEqual(40);
      }
    }
  });

  it("draws distinct idle directions and three poses per direction", () => {
    const canvas = makeCanvas();
    composeAvatarSheetToCanvas(canvas, DEFAULT_AVATAR);
    const rects = drawnRects(canvas);
    const idle = new Set<string>();

    AVATAR_DIRECTIONS.forEach((_direction, index) => {
      const base = index * FRAMES_PER_DIRECTION;
      const poses = Array.from({ length: 4 }, (_, pose) =>
        JSON.stringify(frameRects(rects, base + pose)),
      );

      expect(new Set(poses).size).toBe(4);
      idle.add(poses[0]);
    });

    expect(idle.size).toBe(4);
  });

  it("shows two eyes south, one in profile and none from behind", () => {
    const canvas = makeCanvas();
    const half = { ...DEFAULT_HALF, eye_color: "violet", hair_color: "pink" };
    composeAvatarSheetToCanvas(canvas, { left: half, right: half });
    const rects = drawnRects(canvas);

    AVATAR_DIRECTIONS.forEach((facing, index) => {
      for (let pose = 0; pose < FRAMES_PER_DIRECTION; pose += 1) {
        const frame = frameRects(rects, index * FRAMES_PER_DIRECTION + pose);
        const eyes = frame.filter((r) => r.color === EYE_COLORS.violet);
        expect(eyes).toHaveLength(
          facing === "south" ? 2 : facing === "north" ? 0 : 1,
        );
        if (facing === "east") expect(eyes[0].x).toBeGreaterThan(16);
        if (facing === "west") expect(eyes[0].x).toBeLessThan(16);
        if (facing === "north") {
          expect(frame.filter((r) =>
            r.color === HAIR_COLORS.pink && r.width === 7 && r.height === 9,
          )).toHaveLength(2);
        }
      }
    });
  });

  it.each(["east", "west"] as const)(
    "swings opposite limbs through separated %s strides and rests at idle",
    (facing) => {
      const canvas = makeCanvas();
      composeAvatarSheetToCanvas(canvas, DEFAULT_AVATAR);
      const rects = drawnRects(canvas);
      const base = AVATAR_DIRECTIONS.indexOf(facing) * FRAMES_PER_DIRECTION;
      const sign = facing === "east" ? 1 : -1;

      function limbs(pose: number) {
        const frame = frameRects(rects, base + pose);
        const shoes = frame.filter((r) =>
          r.color === "#302b35" && r.width === 7 && r.height === 3,
        );
        const hands = frame.filter((r) =>
          r.color === SKIN_TONE_COLORS.peach &&
          r.width === 2 && r.height === 2 && r.y >= 24,
        );
        expect(shoes).toHaveLength(2);
        expect(hands).toHaveLength(2);
        return { shoes, hands };
      }

      const idle = limbs(0);
      const first = limbs(1);
      const passing = limbs(2);
      const last = limbs(3);

      expect(idle.shoes[0].x).toBe(idle.shoes[1].x);
      expect(idle.shoes.map((r) => r.y)).toEqual([35, 35]);
      expect(idle.hands.map((r) => r.y)).toEqual([27, 27]);
      expect(passing.shoes.map((r) => r.y)).toEqual([33, 35]);

      // The near limb is painted last and moves opposite its paired arm.
      expect((first.shoes[1].x - first.shoes[0].x) * sign).toBe(12);
      expect((last.shoes[1].x - last.shoes[0].x) * sign).toBe(-12);
      expect((first.hands[1].x - idle.hands[1].x) * sign).toBe(-6);
      expect((last.hands[1].x - idle.hands[1].x) * sign).toBe(6);
      expect(first.shoes.map((r) => r.y)).toEqual([33, 35]);
      expect(last.shoes.map((r) => r.y)).toEqual([35, 33]);
    },
  );

  it("alternates shoes, swings hands and bobs the body one pixel", () => {
    const canvas = makeCanvas();
    composeAvatarSheetToCanvas(canvas, DEFAULT_AVATAR);
    const rects = drawnRects(canvas);

    const shoes = (pose: number) => frameRects(rects, pose)
      .filter((r) => r.color === "#302b35")
      .map((r) => r.y);

    const hands = (pose: number) => frameRects(rects, pose)
      .filter((r) =>
        r.color === SKIN_TONE_COLORS.peach &&
        r.width === 2 && r.height === 2 && r.y >= 24,
      )
      .map((r) => r.y);

    expect(shoes(1)).toEqual([36, 33]);
    expect(shoes(3)).toEqual([33, 36]);
    expect(hands(1)).toEqual([25, 28]);
    expect(hands(3)).toEqual([28, 25]);

    const headTop = (pose: number) => Math.min(
      ...frameRects(rects, pose).map((r) => r.y),
    );

    expect(headTop(2)).toBe(headTop(0) - 1);
  });

  it("draws resident frames deterministically for each color seed", () => {
    const first = makeCanvas();
    const second = makeCanvas();
    const other = makeCanvas();

    composeResidentSheetToCanvas(first, 0xff77aa);
    composeResidentSheetToCanvas(second, 0xff77aa);
    composeResidentSheetToCanvas(other, 0x8bd1ff);

    expect(drawnRects(first)).toEqual(drawnRects(second));
    expect(drawnRects(first)).not.toEqual(drawnRects(other));
    expect(frameRects(drawnRects(first), 0))
      .not.toEqual(frameRects(drawnRects(first), 1));
  });
});

describe("AvatarSchema compatibility", () => {
  it("accepts old saves without adding optional attributes", () => {
    expect(AvatarSchema.parse(DEFAULT_AVATAR)).toEqual(DEFAULT_AVATAR);
    expect(Object.keys(AvatarHalfSchema.parse(DEFAULT_HALF))).toHaveLength(4);
  });

  it("retains all five optional attributes independently", () => {
    const avatar = {
      left: {
        ...DEFAULT_HALF,
        hair_color: "teal",
        clothing_color: "purple",
        eye_color: "hazel",
        accessory: "headphones",
        facial_hair: "mustache",
      },
      right: DEFAULT_HALF,
    };

    expect(AvatarSchema.parse(avatar)).toEqual(avatar);
  });

  it.each([
    "hair_color", "clothing_color", "eye_color", "accessory", "facial_hair",
  ])("enforces optional string bounds for %s", (field) => {
    for (const value of ["", "x".repeat(33), 42, null, false]) {
      expect(AvatarHalfSchema.safeParse({
        ...DEFAULT_HALF,
        [field]: value,
      }).success).toBe(false);
    }

    for (const value of ["x", "x".repeat(32)]) {
      expect(AvatarHalfSchema.safeParse({
        ...DEFAULT_HALF,
        [field]: value,
      }).success).toBe(true);
    }
  });
});
