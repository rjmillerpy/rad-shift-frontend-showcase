"use client";
import React, { useEffect, useId, useRef } from "react";
import type { Avatar, AvatarHalf } from "../data/schema";
import { composeAvatarToCanvas } from "./composeAvatar";
import { PREVIEW_HEIGHT_PX, PREVIEW_WIDTH_PX } from "./constants";

type Props = {
  avatar: Avatar;
  scale?: number;
};

function describeHalf(half: AvatarHalf): string {
  return [
    half.gender,
    `${half.skin_tone} skin`,
    `${half.hair_color ?? "default"} hair color`,
    `${half.clothing_color ?? "default"} clothing color`,
    `${half.eye_color ?? "default"} eyes`,
    `accessory ${half.accessory ?? "none"}`,
    `facial hair ${half.facial_hair ?? "none"}`,
  ].join(", ").replace(/_/g, " ");
}

export default function AvatarPreview({ avatar, scale = 2 }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const descriptionId = useId();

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
        aria-describedby={descriptionId}
        style={{
          width: "100%",
          height: "auto",
          imageRendering: "pixelated",
          display: "block",
        }}
      />
      <span id={descriptionId} hidden>
        Left side {describeHalf(avatar.left)}.
        Right side {describeHalf(avatar.right)}.
      </span>
    </div>
  );
}
