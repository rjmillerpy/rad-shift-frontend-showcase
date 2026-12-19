"use client";

import {
  useId,
  type ComponentPropsWithRef,
  type ReactNode,
} from "react";
import { Surface } from "./Surface";

interface SharedWellProps {
  label?: ReactNode;
  hideLabel?: boolean;
  wrapperClassName?: string;
}

export type WellProps = SharedWellProps & (
  | ({ as?: "input" } & ComponentPropsWithRef<"input">)
  | ({ as: "textarea" } & ComponentPropsWithRef<"textarea">)
  | ({ as: "select" } & ComponentPropsWithRef<"select">)
);

export function Well({
  label,
  hideLabel = false,
  wrapperClassName,
  ...control
}: WellProps) {
  const generatedId = useId();
  const id = control.id ?? generatedId;
  const className = `st-field ${control.className ?? ""}`.trim();

  let field: ReactNode;

  if (control.as === "textarea") {
    const { as, ...props } = control;
    field = as === "textarea" && (
      <textarea {...props} className={className} id={id} />
    );
  } else if (control.as === "select") {
    const { as, ...props } = control;
    field = as === "select" && (
      <select {...props} className={className} id={id} />
    );
  } else {
    const { as, ...props } = control;
    field = (as === undefined || as === "input") && (
      <input {...props} className={className} id={id} />
    );
  }

  const well = (
    <Surface surfaceRole="well" className={wrapperClassName}>
      {field}
    </Surface>
  );

  if (label == null) return well;

  return (
    <div className="st-field-label">
      <label htmlFor={id} className={hideLabel ? "sr" : undefined}>
        {label}
      </label>
      {well}
    </div>
  );
}
