"use client";
import React, { useEffect, useRef } from "react";
import type { Avatar } from "../data/schema";
import { composeAvatarToCanvas } from "./composeAvatar";
import { PREVIEW_HEIGHT_PX, PREVIEW_WIDTH_PX } from "./constants";

type Props = {
  avatar: Avatar;
  scale?: number;
};

export default function AvatarPreview({ avatar, scale = 2 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (canvasRef.current) {
      composeAvatarToCanvas(canvasRef.current, avatar);
    }
  }, [avatar]);

  return (
    <div
      className="amble-preview"
      style={{ width: PREVIEW_WIDTH_PX * scale, maxWidth: "100%" }}
    >
      <canvas
        ref={canvasRef}
        data-testid="amble-avatar-preview"
        width={PREVIEW_WIDTH_PX}
        height={PREVIEW_HEIGHT_PX}
        role="img"
        aria-label={`Avatar preview. Left side ${avatar.left.hairstyle} hair and ${avatar.left.clothing}. Right side ${avatar.right.hairstyle} hair and ${avatar.right.clothing}.`}
        style={{
          width: "100%",
          height: "auto",
          imageRendering: "pixelated",
          display: "block",
        }}
      />
    </div>
  );
}
