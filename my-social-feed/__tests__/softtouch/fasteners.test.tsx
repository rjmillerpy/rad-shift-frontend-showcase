import { render } from "@testing-library/react";
import { Surface } from "@/components/softtouch/Surface";
import {
  containsBox,
  expandBox,
  geometryLength,
  intersects,
  makeShape,
  planFasteners,
  splitGeometry,
  type Shape,
} from "@/lib/softtouch/fasteners";

const hardware = { size: 14, inset: 7, pad: 0 };

function rectangle(width = 320, height = 180, radius = "0px"): Shape {
  const shape = makeShape(width, height, [radius, radius, radius, radius]);
  if (!shape) throw new Error("Invalid fixture");
  return shape;
}

describe("fastener geometry", () => {
  it("parses CSS lengths and preserves calc expressions", () => {
    expect(geometryLength("calc(100% - 8px)", 230)).toBe(222);
    expect(geometryLength("50%", 80)).toBe(40);
    expect(geometryLength("2rem", 80)).toBeNaN();
    expect(geometryLength("var(--unknown)", 80)).toBeNaN();

    expect(splitGeometry("calc(100% - 5px) 12px")).toEqual([
      "calc(100% - 5px)", "12px",
    ]);
  });

  it("normalizes overlapping elliptical radii", () => {
    const shape = rectangle(100, 50, "80px 40px");
    expect(shape.radii[0]).toEqual([50, 25]);
  });

  it("rejects unsupported clipping and invalid geometry", () => {
    expect(makeShape(0, 100, ["0", "0", "0", "0"])).toBeNull();

    expect(makeShape(
      100, 100, ["0", "0", "0", "0"], "circle(25%)",
    )).toBeNull();

    expect(makeShape(
      100, 100, ["0", "0", "0", "0"], "polygon(0 0, 10px 10px)",
    )).toBeNull();

    expect(makeShape(
      100, 100, ["0", "bad", "0", "0"],
    )).toBeNull();
  });

  it("includes the shifted contact shadow in the footprint", () => {
    const plan = planFasteners({ shape: rectangle(), hardware });
    expect(plan).toHaveLength(2);
    expect(plan[0].x).toBe(8);
    expect(plan[0].y).toBe(8);
    expect(plan[0].box.r - plan[0].box.l).toBeCloseTo(14.84);
  });

  it("reserves an additional pixel beyond the minimum six-pixel inset", () => {
    const plan = planFasteners({
      shape: rectangle(),
      hardware: { size: 10, inset: 1, pad: 0 },
    });

    expect(plan[0].box.l).toBe(7);
    expect(plan[0].box.t).toBe(7);
  });

  it("accounts for padded material response", () => {
    const plan = planFasteners({
      shape: rectangle(),
      hardware: { size: 12, inset: 6, pad: 3 },
    });

    expect(plan[0].x).toBe(10);
    expect(plan[0].box.r - plan[0].box.l).toBe(18);
  });

  it.each(["0px", "12px", "20px 19px", "27px 25px", "37px 35px"])(
    "certifies complete footprints against rounded corners %s",
    (radius) => {
      const shape = rectangle(420, 270, radius);
      const plan = planFasteners({ shape, hardware, housing: true });

      expect(plan).toHaveLength(4);

      for (const pin of plan) {
        expect(containsBox(shape, expandBox(pin.box, 8))).toBe(true);
      }

      for (const [index, pin] of plan.entries()) {
        for (const other of plan.slice(index + 1)) {
          expect(intersects(pin.box, other.box, 7)).toBe(false);
        }
      }
    },
  );

  it("rejects a rectangle that overlaps the rounded cutaway", () => {
    const shape = rectangle(200, 100, "25px");

    expect(containsBox(shape, { l: 0, t: 0, r: 15, b: 15 })).toBe(false);
    expect(containsBox(shape, { l: 10, t: 10, r: 25, b: 25 })).toBe(true);
  });

  it("respects clipped polygon edges and tangencies", () => {
    const shape = makeShape(
      320,
      180,
      ["0", "0", "0", "0"],
      "polygon(12px 0, 100% 0, 100% 100%, 0 100%, 0 12px)",
    );

    if (!shape) throw new Error("Invalid polygon fixture");

    expect(containsBox(shape, { l: 6, t: 6, r: 20, b: 20 })).toBe(false);

    const plan = planFasteners({ shape, hardware, four: true });
    expect(plan.length).toBeGreaterThan(0);

    for (const pin of plan) {
      expect(containsBox(shape, expandBox(pin.box, 8))).toBe(true);
    }
  });

  it("falls back to a complete diagonal when four screws do not fit", () => {
    const plan = planFasteners({
      shape: rectangle(),
      hardware,
      four: true,
      obstacles: [{ l: 0, t: 0, r: 60, b: 60 }],
    });

    expect(plan.map(({ corner }) => corner)).toEqual(["tr", "bl"]);
  });

  it("returns no orphan when every pattern is obstructed", () => {
    expect(planFasteners({
      shape: rectangle(),
      hardware,
      obstacles: [{ l: 0, t: 0, r: 320, b: 180 }],
      four: true,
    })).toEqual([]);
  });

  it("rejects undersized hosts and invalid hardware", () => {
    expect(planFasteners({ shape: rectangle(35, 25), hardware })).toEqual([]);

    expect(planFasteners({
      shape: rectangle(),
      hardware: { size: NaN, pad: 0, inset: 7 },
    })).toEqual([]);
  });
});

describe("Fasteners DOM", () => {
  it("retains four inert measurable sprites without display:none", () => {
    const { container } = render(
      <Surface fasteners>Content</Surface>,
    );

    const sprites = Array.from(container.querySelectorAll<HTMLElement>(".fx"));

    expect(sprites).toHaveLength(4);

    for (const sprite of sprites) {
      expect(sprite).toHaveAttribute("aria-hidden", "true");
      expect(sprite.style.display).not.toBe("none");
      expect(getComputedStyle(sprite).display).not.toBe("none");
      expect(sprite).not.toHaveAttribute("data-fit");
      expect(sprite.dataset.variant).toMatch(/^[123]$/);
    }
  });

  it("does not create hardware without an explicit request", () => {
    const { container } = render(<Surface />);
    expect(container.querySelector(".fx")).toBeNull();
  });
});
