import type { ElementType } from "react";
import { Surface, type SurfaceProps } from "./Surface";

export type PanelProps<T extends ElementType = "div"> =
  Omit<SurfaceProps<T>, "surfaceRole">;

export function Panel<T extends ElementType = "div">(props: PanelProps<T>) {
  return (
    <Surface<T>
      {...(props as SurfaceProps<T>)}
      surfaceRole="panel"
    />
  );
}
