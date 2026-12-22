import React from "react";
import { render, screen } from "@testing-library/react";
import AvatarPreview from "@/app/amble/character/AvatarPreview";
import { DEFAULT_HALF, PREVIEW_HEIGHT_PX, PREVIEW_WIDTH_PX } from "@/app/amble/character/constants";
import type { Avatar } from "@/app/amble/data/schema";

const AVATAR: Avatar = { left: DEFAULT_HALF, right: DEFAULT_HALF };

describe("AvatarPreview", () => {
  it("renders a canvas at the configured logical dimensions", () => {
    render(<AvatarPreview avatar={AVATAR} />);
    const canvas = screen.getByTestId("amble-avatar-preview") as HTMLCanvasElement;
    expect(canvas.width).toBe(PREVIEW_WIDTH_PX);
    expect(canvas.height).toBe(PREVIEW_HEIGHT_PX);
  });

  it("scales the responsive preview while preserving the canvas aspect ratio", () => {
    render(<AvatarPreview avatar={AVATAR} scale={3} />);
    const canvas = screen.getByTestId("amble-avatar-preview") as HTMLCanvasElement;
    const preview = canvas.parentElement!;

    expect(preview).toHaveClass("amble-preview");
    expect(preview.style.width).toBe(`${PREVIEW_WIDTH_PX * 3}px`);
    expect(preview.style.maxWidth).toBe("100%");
    expect(canvas.style.width).toBe("100%");
    expect(canvas.style.height).toBe("auto");
    expect(canvas.width).toBe(PREVIEW_WIDTH_PX);
    expect(canvas.height).toBe(PREVIEW_HEIGHT_PX);
  });

  it("re-runs composition when the avatar prop changes", () => {
    const { rerender } = render(<AvatarPreview avatar={AVATAR} />);
    const canvas = screen.getByTestId("amble-avatar-preview") as HTMLCanvasElement;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const ctx = canvas.getContext("2d") as any;
    const before = ctx.__getEvents().length;
    rerender(
      <AvatarPreview
        avatar={{ ...AVATAR, right: { ...DEFAULT_HALF, hairstyle: "long" } }}
      />,
    );
    expect(ctx.__getEvents().length).toBeGreaterThan(before);
  });
});
