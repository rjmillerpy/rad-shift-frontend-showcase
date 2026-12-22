"use client";
import React, { memo, useEffect, useRef } from "react";
import type { AvatarHalf } from "../data/schema";
import { composeHeadToCanvas } from "./composeAvatar";

type Props = {
  id: string;
  color: string;
  preview?: AvatarHalf;
  selected: boolean;
  onSelect: (id: string) => void;
  label?: string;
  name?: string;
};

function AttributeSwatch({
  id,
  color,
  preview,
  selected,
  onSelect,
  label,
  name,
}: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (preview && canvas.current) composeHeadToCanvas(canvas.current, preview);
  }, [preview]);

  return (
    <button
      type="button"
      className="amble-swatch"
      data-testid={`amble-swatch-${id}`}
      aria-label={label ?? id}
      aria-pressed={selected}
      onClick={() => onSelect(id)}
      style={{
        minWidth: 44,
        minHeight: 44,
        maxWidth: "100%",
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexWrap: "wrap",
        gap: 5,
        padding: "6px 9px",
        boxSizing: "border-box",
        whiteSpace: "normal",
        overflowWrap: "anywhere",
        textTransform: "lowercase",
      }}
    >
      {preview ? (
        <span aria-hidden="true" style={{ display: "contents" }}>
          <canvas
            ref={canvas}
            width={26}
            height={26}
            style={{
              width: 16,
              height: 16,
              flexShrink: 0,
              display: "block",
              imageRendering: "pixelated",
            }}
          />
        </span>
      ) : color && (
        <span
          className="amble-swatch-color"
          aria-hidden="true"
          style={{
            backgroundColor: color,
            width: 16,
            height: 16,
            flexShrink: 0,
            display: "inline-block",
            border: "1px solid currentColor",
            borderRadius: 3,
          }}
        />
      )}
      <span>{name ?? label ?? id}</span>
      {selected && <span aria-hidden="true">✓</span>}
    </button>
  );
}

export default memo(AttributeSwatch);
