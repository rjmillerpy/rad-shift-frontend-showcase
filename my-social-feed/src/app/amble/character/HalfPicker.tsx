"use client";
import React, { useId, useState } from "react";
import type { AvatarHalf } from "../data/schema";
import AttributeSwatch from "./AttributeSwatch";
import {
  ACCESSORY_IDS,
  ATTRIBUTE_GROUP_LABELS,
  CLOTHING_COLOR_IDS,
  CLOTHING_COLOR_PALETTE,
  CLOTHING_COLORS,
  CLOTHING_IDS,
  EYE_COLOR_IDS,
  EYE_COLORS,
  FACIAL_HAIR_IDS,
  GENDER_IDS,
  HAIR_COLOR_IDS,
  HAIR_COLORS,
  HAIRSTYLE_COLORS,
  HAIRSTYLE_IDS,
  SKIN_TONE_COLORS,
  SKIN_TONE_IDS,
} from "./constants";

type Props = {
  side: "left" | "right";
  half: AvatarHalf;
  onChange: (next: AvatarHalf) => void;
};

const GENDER_COLORS = {
  boy: "#7c9db7",
  girl: "#bc8496",
};

type Field = keyof AvatarHalf;

type Group = {
  field: Field;
  prefix: string;
  ids: readonly string[];
  colors?: Readonly<Record<string, string>>;
  canReset?: boolean;
};

const MAIN_GROUPS: readonly Group[] = [
  {
    field: "gender",
    prefix: "gender",
    ids: GENDER_IDS,
    colors: GENDER_COLORS,
  },
  {
    field: "skin_tone",
    prefix: "skin",
    ids: SKIN_TONE_IDS,
    colors: SKIN_TONE_COLORS,
  },
  {
    field: "hairstyle",
    prefix: "hair",
    ids: HAIRSTYLE_IDS,
  },
  {
    field: "hair_color",
    prefix: "hair_color",
    ids: HAIR_COLOR_IDS,
    colors: HAIR_COLORS,
    canReset: true,
  },
  {
    field: "clothing",
    prefix: "clothing",
    ids: CLOTHING_IDS,
  },
  {
    field: "clothing_color",
    prefix: "clothing_color",
    ids: CLOTHING_COLOR_IDS,
    colors: CLOTHING_COLOR_PALETTE,
    canReset: true,
  },
];

const EXTRA_GROUPS: readonly Group[] = [
  {
    field: "eye_color",
    prefix: "eye_color",
    ids: EYE_COLOR_IDS,
    colors: EYE_COLORS,
    canReset: true,
  },
  {
    field: "accessory",
    prefix: "accessory",
    ids: ACCESSORY_IDS,
  },
  {
    field: "facial_hair",
    prefix: "facial_hair",
    ids: FACIAL_HAIR_IDS,
  },
];

function title(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function readable(value: string): string {
  return value.replace(/_/g, " ");
}

function paletteValue(
  palette: Readonly<Record<string, string>>,
  value: string | undefined,
  fallback: string,
): string {
  return value && Object.prototype.hasOwnProperty.call(palette, value)
    ? palette[value]
    : fallback;
}

export default function HalfPicker({ side, half, onChange }: Props) {
  const [expanded, setExpanded] = useState(false);
  const extraId = useId();

  function defaultColor(field: Field): string {
    if (field === "hair_color") {
      return paletteValue(
        HAIRSTYLE_COLORS, half.hairstyle, HAIRSTYLE_COLORS.short,
      );
    }
    if (field === "clothing_color") {
      return paletteValue(
        CLOTHING_COLORS, half.clothing, CLOTHING_COLORS.hoodie,
      );
    }
    return "#282739";
  }

  function select(field: Field, value: string | undefined) {
    const next = { ...half };

    if (value === undefined) {
      if (
        field === "hair_color" ||
        field === "clothing_color" ||
        field === "eye_color"
      ) {
        delete next[field];
      }
    } else if (field === "gender") {
      if (value !== "boy" && value !== "girl") return;
      next.gender = value;
    } else {
      next[field] = value;
    }

    onChange(next);
  }

  function renderGroup(group: Group) {
    const { field, prefix, ids, colors, canReset } = group;
    const label = ATTRIBUTE_GROUP_LABELS[field];
    const current = half[field] ??
      (field === "accessory" || field === "facial_hair" ? "none" : undefined);

    return (
      <Row key={field} label={label}>
        {canReset && (
          <AttributeSwatch
            id={`${side}-${prefix}-default`}
            color={defaultColor(field)}
            selected={current === undefined}
            label={`default ${label.toLowerCase()} (${side})`}
            name="default"
            onSelect={() => select(field, undefined)}
          />
        )}

        {ids.map((id) => {
          const name = readable(id);
          const suffix = field === "gender"
            ? ""
            : ` ${label.toLowerCase()}`;

          let color = colors?.[id] ?? "";
          let preview: AvatarHalf | undefined;

          if (field === "hairstyle") {
            preview = {
              ...half, hairstyle: id, accessory: "none", facial_hair: "none",
            };
          } else if (field === "accessory") {
            preview = { ...half, accessory: id };
          } else if (field === "facial_hair") {
            preview = { ...half, facial_hair: id, accessory: "none" };
          }

          if (field === "clothing") {
            color = paletteValue(
              CLOTHING_COLOR_PALETTE,
              half.clothing_color,
              paletteValue(CLOTHING_COLORS, id, CLOTHING_COLORS.hoodie),
            );
          }

          return (
            <AttributeSwatch
              key={id}
              id={`${side}-${prefix}-${id}`}
              color={color}
              preview={preview}
              selected={current === id}
              label={`${name}${suffix} (${side})`}
              name={name}
              onSelect={() => select(field, id)}
            />
          );
        })}
      </Row>
    );
  }

  return (
    <section
      className="amble-half"
      data-testid={`amble-half-picker-${side}`}
      aria-label={`${title(side)} side`}
      style={{ minWidth: 0, maxWidth: "100%" }}
    >
      <h3
        aria-label={`${title(side)} side`}
        style={{ textTransform: "lowercase" }}
      >
        {title(side)} side
      </h3>

      {MAIN_GROUPS.map(renderGroup)}

      <button
        type="button"
        data-testid={`amble-half-more-${side}`}
        aria-label={`more options (${side})`}
        aria-expanded={expanded}
        aria-controls={extraId}
        onClick={() => setExpanded((open) => !open)}
        style={{ minWidth: 44, minHeight: 44, width: "100%" }}
      >
        <span aria-hidden="true">{expanded ? "−" : "+"}</span>
        {" more"}
      </button>

      <div id={extraId} hidden={!expanded}>
        {expanded && EXTRA_GROUPS.map(renderGroup)}
      </div>
    </section>
  );
}

function Row({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <fieldset
      className="amble-attribute"
      aria-label={label}
      style={{
        minInlineSize: 0,
        minWidth: 0,
        maxWidth: "100%",
        boxSizing: "border-box",
        marginInline: 0,
      }}
    >
      <legend style={{ textTransform: "lowercase" }}>{label}</legend>
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: 6,
          minWidth: 0,
        }}
      >
        {children}
      </div>
    </fieldset>
  );
}
