import type { ComponentPropsWithRef } from "react";
import { Surface } from "./Surface";

export interface IconCapProps extends ComponentPropsWithRef<"span"> {
  accent?: boolean;
}

export function IconCap({
  accent = false,
  className = "",
  children,
  ...props
}: IconCapProps) {
  return (
    <Surface
      {...props}
      as="span"
      surfaceRole={accent ? "pill" : "key"}
      className={`icon-cap${accent ? " pluscap" : ""} ${className}`.trim()}
      aria-hidden="true"
    >
      {children}
    </Surface>
  );
}
