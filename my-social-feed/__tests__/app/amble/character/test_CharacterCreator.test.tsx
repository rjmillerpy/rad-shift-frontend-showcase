import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import CharacterCreator from "@/app/amble/character/CharacterCreator";
import { DEFAULT_HALF } from "@/app/amble/character/constants";
import { AvatarSchema } from "@/app/amble/data/schema";

const INITIAL = { left: DEFAULT_HALF, right: DEFAULT_HALF };

describe("CharacterCreator", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("renders both halves + preview + save button", () => {
    render(<CharacterCreator onSave={jest.fn()} />);
    expect(screen.getByTestId("amble-half-picker-left")).toBeInTheDocument();
    expect(screen.getByTestId("amble-half-picker-right")).toBeInTheDocument();
    expect(screen.getByTestId("amble-avatar-preview")).toBeInTheDocument();
    expect(screen.getByTestId("amble-creator-save")).toBeInTheDocument();
  });

  it("save calls onSave with the composed avatar", async () => {
    const onSave = jest.fn().mockResolvedValue(undefined);
    render(<CharacterCreator initial={INITIAL} onSave={onSave} />);
    fireEvent.click(screen.getByTestId("amble-creator-save"));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0][0]).toEqual(INITIAL);
  });

  it("changing the left side sends the new half in the next save", async () => {
    const onSave = jest.fn().mockResolvedValue(undefined);
    render(<CharacterCreator initial={INITIAL} onSave={onSave} />);
    fireEvent.click(screen.getByTestId("amble-swatch-left-skin-copper"));
    fireEvent.click(screen.getByTestId("amble-creator-save"));
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    expect(onSave.mock.calls[0][0].left.skin_tone).toBe("copper");
    expect(onSave.mock.calls[0][0].right.skin_tone).toBe(DEFAULT_HALF.skin_tone);
  });

  it("'copy left to right' mirrors the current left side onto the right", async () => {
    const onSave = jest.fn().mockResolvedValue(undefined);
    render(<CharacterCreator initial={INITIAL} onSave={onSave} />);
    fireEvent.click(screen.getByTestId("amble-swatch-left-hair-long"));
    fireEvent.click(screen.getByTestId("amble-creator-match-left-to-right"));
    fireEvent.click(screen.getByTestId("amble-creator-save"));
    await waitFor(() => expect(onSave).toHaveBeenCalled());
    const saved = onSave.mock.calls[0][0];
    expect(saved.left.hairstyle).toBe("long");
    expect(saved.right.hairstyle).toBe("long");
  });

  it("disables the save button while saving", () => {
    render(<CharacterCreator saving onSave={jest.fn()} />);
    const btn = screen.getByTestId("amble-creator-save") as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    expect(btn.textContent).toMatch(/saving/i);
    expect(screen.getByTestId("amble-creator-randomize")).toBeDisabled();
    expect(screen.getByTestId("amble-half-more-left")).toBeDisabled();
  });

  it("shows a cancel button only when onCancel is provided", () => {
    const { rerender } = render(<CharacterCreator onSave={jest.fn()} />);
    expect(screen.queryByTestId("amble-creator-cancel")).not.toBeInTheDocument();
    rerender(<CharacterCreator onSave={jest.fn()} onCancel={jest.fn()} />);
    expect(screen.getByTestId("amble-creator-cancel")).toBeInTheDocument();
  });

  it("randomizes both halves and saves valid extended attributes", async () => {
    const onSave = jest.fn().mockResolvedValue(undefined);
    render(<CharacterCreator initial={INITIAL} onSave={onSave} />);

    jest.spyOn(Math, "random").mockReturnValue(0.99);
    fireEvent.click(screen.getByRole("button", { name: "randomize" }));

    expect(screen.getByRole("status")).toHaveTextContent(/randomized/i);
    expect(onSave).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId("amble-creator-save"));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));

    const avatar = onSave.mock.calls[0][0];
    expect(AvatarSchema.parse(avatar)).toEqual(avatar);

    for (const half of [avatar.left, avatar.right]) {
      expect(half).toMatchObject({
        gender: "girl",
        hairstyle: "bald",
        clothing: "tracksuit",
        hair_color: "teal",
        clothing_color: "white",
        eye_color: "violet",
        accessory: "bow",
        facial_hair: "beard",
      });
    }
  });

  it("keeps each more fold independent and preserves collapsed values", async () => {
    const onSave = jest.fn().mockResolvedValue(undefined);
    render(<CharacterCreator initial={INITIAL} onSave={onSave} />);

    const left = screen.getByTestId("amble-half-more-left");
    const right = screen.getByTestId("amble-half-more-right");

    expect(left).toHaveAttribute("aria-expanded", "false");
    expect(right).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByTestId("amble-swatch-left-accessory-cap"))
      .not.toBeInTheDocument();

    fireEvent.click(left);
    expect(left).toHaveAttribute("aria-expanded", "true");
    expect(right).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(screen.getByTestId("amble-swatch-left-accessory-cap"));
    fireEvent.click(screen.getByTestId("amble-swatch-left-eye_color-green"));
    fireEvent.click(screen.getByTestId("amble-swatch-left-facial_hair-beard"));
    fireEvent.click(left);

    expect(left).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(screen.getByTestId("amble-creator-save"));
    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));

    expect(onSave.mock.calls[0][0]).toEqual({
      left: {
        ...DEFAULT_HALF,
        accessory: "cap",
        eye_color: "green",
        facial_hair: "beard",
      },
      right: DEFAULT_HALF,
    });
  });

  it("copies extended attributes and keeps explicit colors across shape changes", async () => {
    const onSave = jest.fn().mockResolvedValue(undefined);
    render(<CharacterCreator onSave={onSave} />);

    fireEvent.click(screen.getByTestId("amble-swatch-left-hair_color-blue"));
    fireEvent.click(screen.getByTestId("amble-swatch-left-hair-braids"));
    fireEvent.click(screen.getByTestId("amble-swatch-left-clothing_color-red"));
    fireEvent.click(screen.getByTestId("amble-swatch-left-clothing-skirt"));
    fireEvent.click(screen.getByTestId("amble-half-more-left"));
    fireEvent.click(screen.getByTestId("amble-swatch-left-accessory-scarf"));
    fireEvent.click(screen.getByTestId("amble-creator-match-left-to-right"));
    fireEvent.click(screen.getByTestId("amble-creator-save"));

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    const saved = onSave.mock.calls[0][0];

    expect(saved.left).toEqual(saved.right);
    expect(saved.left).toMatchObject({
      hairstyle: "braids",
      hair_color: "blue",
      clothing: "skirt",
      clothing_color: "red",
      accessory: "scarf",
    });
  });

  it("can restore legacy default color behavior", async () => {
    const onSave = jest.fn().mockResolvedValue(undefined);
    render(<CharacterCreator onSave={onSave} />);

    fireEvent.click(screen.getByTestId("amble-swatch-left-hair_color-pink"));
    fireEvent.click(screen.getByTestId("amble-swatch-left-hair_color-default"));
    fireEvent.click(screen.getByTestId("amble-creator-save"));

    await waitFor(() => expect(onSave).toHaveBeenCalledTimes(1));
    expect(onSave.mock.calls[0][0]).toEqual(INITIAL);
  });

  it("retains the existing accessible names", () => {
    render(<CharacterCreator onSave={jest.fn()} />);

    expect(screen.getByRole("button", { name: "Save avatar" }))
      .toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy left to right →" }))
      .toBeInTheDocument();
    expect(screen.getByRole("button", { name: "long hair (left)" }))
      .toBeInTheDocument();

    expect(screen.getByRole("img", {
      name: "Avatar preview. Left side short hair and hoodie. Right side short hair and hoodie.",
    })).toBeInTheDocument();
  });
});
