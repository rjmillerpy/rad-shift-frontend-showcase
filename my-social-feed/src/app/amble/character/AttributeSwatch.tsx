"use client";
import React, { memo } from "react";

type Props = {
  id: string;
  color: string;
  selected: boolean;
  onSelect: (id: string) => void;
  label?: string;
  name?: string;
};

function AttributeSwatch({
  id,
  color,
  selected,
  onSelect,
  label,
  name,
}: Props) {
  return (
    <button
      type="button"
      className="amble-swatch"
      data-testid={`amble-swatch-${id}`}
      aria-label={label ?? id}
      aria-pressed={selected}
      onClick={() => onSelect(id)}
    >
      <span
        className="amble-swatch-color"
        aria-hidden="true"
        style={{ backgroundColor: color }}
      />
      <span>{name ?? label ?? id}</span>
      {selected && <span aria-hidden="true">✓</span>}
    </button>
  );
}

export default memo(AttributeSwatch);
