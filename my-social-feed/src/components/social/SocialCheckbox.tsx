import type { ComponentPropsWithRef, ReactNode } from "react";
import { IconCap } from "@/components/softtouch/IconCap";

type Props = Omit<
  ComponentPropsWithRef<"input">,
  "type" | "checked" | "children" | "defaultChecked"
> & {
  checked: boolean;
  children: ReactNode;
};

export default function SocialCheckbox({
  checked,
  children,
  ...props
}: Props) {
  return (
    <label className="rs-check">
      <span className="rs-check-control">
        <input {...props} type="checkbox" checked={checked} />
        <IconCap accent={checked}>
          <svg
            className="i"
            viewBox="0 0 24 24"
            aria-hidden="true"
            focusable="false"
          >
            <path d="M5 12.5 9.5 17 19 7" />
          </svg>
        </IconCap>
      </span>
      <span>{children}</span>
    </label>
  );
}
