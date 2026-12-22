"use client";
import React from "react";
import type { AvatarHalf } from "../data/schema";
import AttributeSwatch from "./AttributeSwatch";
import {
  ATTRIBUTE_GROUP_LABELS,
  CLOTHING_COLORS,
  CLOTHING_IDS,
  GENDER_IDS,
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

function title(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export default function HalfPicker({ side, half, onChange }: Props) {
  return (
    <section
      className="amble-half"
      data-testid={`amble-half-picker-${side}`}
      aria-label={`${title(side)} side`}
    >
      <h3>{title(side)} side</h3>

      <Row label={ATTRIBUTE_GROUP_LABELS.gender}>
        {GENDER_IDS.map((id) => (
          <AttributeSwatch
            key={id}
            id={`${side}-gender-${id}`}
            color={GENDER_COLORS[id]}
            selected={half.gender === id}
            label={`${id} (${side})`}
            name={title(id)}
            onSelect={() => onChange({ ...half, gender: id })}
          />
        ))}
      </Row>

      <Row label={ATTRIBUTE_GROUP_LABELS.skin_tone}>
        {SKIN_TONE_IDS.map((id) => (
          <AttributeSwatch
            key={id}
            id={`${side}-skin-${id}`}
            color={SKIN_TONE_COLORS[id]}
            selected={half.skin_tone === id}
            label={`${id} skin (${side})`}
            name={title(id)}
            onSelect={() => onChange({ ...half, skin_tone: id })}
          />
        ))}
      </Row>

      <Row label={ATTRIBUTE_GROUP_LABELS.hairstyle}>
        {HAIRSTYLE_IDS.map((id) => (
          <AttributeSwatch
            key={id}
            id={`${side}-hair-${id}`}
            color={HAIRSTYLE_COLORS[id]}
            selected={half.hairstyle === id}
            label={`${id} hair (${side})`}
            name={title(id)}
            onSelect={() => onChange({ ...half, hairstyle: id })}
          />
        ))}
      </Row>

      <Row label={ATTRIBUTE_GROUP_LABELS.clothing}>
        {CLOTHING_IDS.map((id) => (
          <AttributeSwatch
            key={id}
            id={`${side}-clothing-${id}`}
            color={CLOTHING_COLORS[id]}
            selected={half.clothing === id}
            label={`${id} clothing (${side})`}
            name={title(id)}
            onSelect={() => onChange({ ...half, clothing: id })}
          />
        ))}
      </Row>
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
    <fieldset className="amble-attribute">
      <legend>{label}</legend>
      <div>{children}</div>
    </fieldset>
  );
}
