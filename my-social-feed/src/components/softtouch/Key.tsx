import type { ComponentPropsWithRef } from "react";
import { Surface } from "./Surface";

export interface KeyProps extends ComponentPropsWithRef<"button"> {
  pressed?: boolean;
  fasteners?: boolean;
}

export function Key({
  pressed,
  type = "button",
  "aria-pressed": ariaPressed,
  ...props
}: KeyProps) {
  const state = pressed ?? ariaPressed;

  return (
    <Surface
      {...props}
      as="button"
      type={type}
      surfaceRole="key"
      aria-pressed={state}
      pressed={state === true || state === "true"}
    />
  );
}
