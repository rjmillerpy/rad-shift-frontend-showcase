import React from "react";
import { render, fireEvent, screen } from "@testing-library/react";
import HalfPicker from "@/app/amble/character/HalfPicker";
import {
  ACCESSORY_IDS,
  CLOTHING_COLOR_IDS,
  DEFAULT_HALF,
  EYE_COLOR_IDS,
  FACIAL_HAIR_IDS,
  HAIR_COLOR_IDS,
  HAIRSTYLE_IDS,
} from "@/app/amble/character/constants";

describe("HalfPicker", () => {
  it("renders the picker column for the given side", () => {
    render(<HalfPicker side="left" half={DEFAULT_HALF} onChange={jest.fn()} />);
    expect(screen.getByTestId("amble-half-picker-left")).toBeInTheDocument();
  });

  it("uses pixelated head previews for every hairstyle, including bald", () => {
    render(<HalfPicker side="left" half={DEFAULT_HALF} onChange={jest.fn()} />);

    for (const id of HAIRSTYLE_IDS) {
      const button = screen.getByTestId(`amble-swatch-left-hair-${id}`);
      const canvas = button.querySelector("canvas");
      expect(canvas?.closest("[aria-hidden=\"true\"]")).not.toBeNull();
      expect(canvas).toHaveStyle({
        width: "16px",
        height: "16px",
        imageRendering: "pixelated",
      });
      expect(button.querySelector(".amble-swatch-color")).toBeNull();
      expect(button).toHaveStyle({ minWidth: "44px", minHeight: "44px" });
    }

    for (const id of ["skin-peach", "hair_color-pink", "clothing_color-blue"]) {
      const button = screen.getByTestId(`amble-swatch-left-${id}`);
      expect(button.querySelector("canvas")).toBeNull();
      expect(button.querySelector(".amble-swatch-color")).toBeInTheDocument();
    }
  });

  it.each<[string, string, keyof typeof DEFAULT_HALF]>([
    ["gender", "left-gender-girl", "gender"],
    ["skin", "left-skin-copper", "skin_tone"],
    ["hair", "left-hair-long", "hairstyle"],
    ["clothing", "left-clothing-dress", "clothing"],
    ["hair color", "left-hair_color-pink", "hair_color"],
    ["clothing color", "left-clothing_color-blue", "clothing_color"],
  ])("clicking a %s swatch fires onChange with the new value", (_group, testid, key) => {
    const onChange = jest.fn();
    render(<HalfPicker side="left" half={DEFAULT_HALF} onChange={onChange} />);
    fireEvent.click(screen.getByTestId(`amble-swatch-${testid}`));
    expect(onChange).toHaveBeenCalledTimes(1);
    const updated = onChange.mock.calls[0][0];
    expect(updated[key]).not.toBe(DEFAULT_HALF[key]);

    for (const otherKey of Object.keys(DEFAULT_HALF) as (keyof typeof DEFAULT_HALF)[]) {
      if (otherKey !== key) expect(updated[otherKey]).toBe(DEFAULT_HALF[otherKey]);
    }
  });

  it("shows aria-pressed on the currently selected swatch", () => {
    render(<HalfPicker side="left" half={DEFAULT_HALF} onChange={jest.fn()} />);
    expect(
      screen.getByTestId("amble-swatch-left-gender-boy").getAttribute("aria-pressed"),
    ).toBe("true");
    expect(
      screen.getByTestId("amble-swatch-left-gender-girl").getAttribute("aria-pressed"),
    ).toBe("false");
  });

  it("shows default color options for an old avatar", () => {
    render(<HalfPicker side="left" half={DEFAULT_HALF} onChange={jest.fn()} />);

    for (const field of ["hair_color", "clothing_color"]) {
      expect(screen.getByTestId(`amble-swatch-left-${field}-default`))
        .toHaveAttribute("aria-pressed", "true");
    }
  });

  it("renders all optional groups with accessible fold controls", () => {
    render(<HalfPicker side="right" half={DEFAULT_HALF} onChange={jest.fn()} />);

    const more = screen.getByRole("button", {
      name: "more options (right)",
    });

    expect(more).toHaveAttribute("aria-expanded", "false");
    const controlledId = more.getAttribute("aria-controls")!;
    expect(document.getElementById(controlledId)).toHaveAttribute("hidden");

    fireEvent.click(more);
    expect(more).toHaveAttribute("aria-expanded", "true");
    expect(document.getElementById(controlledId)).not.toHaveAttribute("hidden");

    for (const [field, ids] of [
      ["hair_color", HAIR_COLOR_IDS],
      ["clothing_color", CLOTHING_COLOR_IDS],
      ["eye_color", EYE_COLOR_IDS],
      ["accessory", ACCESSORY_IDS],
      ["facial_hair", FACIAL_HAIR_IDS],
    ] as const) {
      for (const id of ids) {
        const swatch = screen.getByTestId(`amble-swatch-right-${field}-${id}`);
        expect(swatch).toHaveAccessibleName();
        expect(swatch).toHaveStyle({ minWidth: "44px", minHeight: "44px" });
        if (field === "accessory" || field === "facial_hair") {
          expect(swatch.querySelector("canvas")?.closest("[aria-hidden=\"true\"]")).not.toBeNull();
        } else {
          expect(swatch.querySelector("canvas")).toBeNull();
          expect(swatch.querySelector(".amble-swatch-color")).toBeInTheDocument();
        }
      }
    }

    expect(screen.getByTestId("amble-swatch-right-accessory-none"))
      .toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("amble-swatch-right-facial_hair-none"))
      .toHaveAttribute("aria-pressed", "true");
  });

  it.each([
    ["eye_color", "hazel"],
    ["accessory", "headphones"],
    ["facial_hair", "mustache"],
  ])("updates %s without changing existing colors", (field, value) => {
    const onChange = jest.fn();
    const half = { ...DEFAULT_HALF, hair_color: "teal", clothing_color: "pink" };

    render(<HalfPicker side="left" half={half} onChange={onChange} />);
    fireEvent.click(screen.getByTestId("amble-half-more-left"));
    fireEvent.click(screen.getByTestId(`amble-swatch-left-${field}-${value}`));

    expect(onChange).toHaveBeenCalledWith({ ...half, [field]: value });
    expect(half).toEqual({
      ...DEFAULT_HALF,
      hair_color: "teal",
      clothing_color: "pink",
    });
  });

  it("keeps wire identifiers lower snake case", () => {
    for (const id of [
      ...HAIR_COLOR_IDS,
      ...CLOTHING_COLOR_IDS,
      ...EYE_COLOR_IDS,
      ...ACCESSORY_IDS,
      ...FACIAL_HAIR_IDS,
    ]) {
      expect(id).toMatch(/^[a-z]+(?:_[a-z]+)*$/);
    }
  });
});
