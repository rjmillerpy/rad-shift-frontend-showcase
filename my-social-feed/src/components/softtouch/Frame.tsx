import type { ElementType } from "react";
import { Surface, type SurfaceProps } from "./Surface";

export type FrameProps<T extends ElementType = "div"> =
  Omit<SurfaceProps<T>, "surfaceRole">;

export function Frame<T extends ElementType = "div">(props: FrameProps<T>) {
  return (
    <Surface<T>
      {...(props as SurfaceProps<T>)}
      surfaceRole="frame"
    />
  );
}
