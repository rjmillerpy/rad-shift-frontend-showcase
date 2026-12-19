import {
  createElement,
  type ComponentPropsWithRef,
  type ElementType,
  type ReactNode,
} from "react";
import { Fasteners } from "./Fasteners";

export type SurfaceRole =
  | "frame"
  | "panel"
  | "key"
  | "well"
  | "input"
  | "row"
  | "pill"
  | "flat";

interface SurfaceOwnProps {
  surfaceRole?: SurfaceRole;
  pressed?: boolean;
  fasteners?: boolean;
  className?: string;
  children?: ReactNode;
}

export type SurfaceProps<T extends ElementType = "div"> =
  SurfaceOwnProps & {
    as?: T;
  } & Omit<ComponentPropsWithRef<T>, keyof SurfaceOwnProps | "as">;

const roleClasses: Record<SurfaceRole, string> = {
  frame: "housing",
  panel: "plate",
  key: "key",
  well: "well",
  input: "well",
  row: "",
  pill: "primary",
  flat: "",
};

export function Surface<T extends ElementType = "div">({
  as,
  surfaceRole = "panel",
  pressed = false,
  fasteners = false,
  className = "",
  children,
  ...props
}: SurfaceProps<T>) {
  const classes = [
    "surface",
    roleClasses[surfaceRole],
    className,
  ].filter(Boolean).join(" ");

  const cap = classes.split(/\s+/).includes("icon-cap");
  const down = pressed && !cap;

  return createElement(
    as ?? "div",
    {
      ...props,
      className: down ? `${classes} is-down` : classes,
      "data-role": surfaceRole === "well" ? "input" : surfaceRole,
      "data-fasteners": fasteners ? "" : undefined,
    },
    <span key="depth" className="depth" aria-hidden="true">
      <span className="skin" />
      <span className="decor" aria-hidden="true" />
    </span>,
    children,
    fasteners ? <Fasteners key="fasteners" /> : null,
  );
}
