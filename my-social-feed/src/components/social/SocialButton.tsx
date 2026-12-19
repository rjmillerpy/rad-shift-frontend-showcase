import type { ComponentPropsWithRef } from "react";
import { Icon, type IconName } from "@/components/softtouch/Icon";
import { IconCap } from "@/components/softtouch/IconCap";
import { Surface } from "@/components/softtouch/Surface";

type Props = ComponentPropsWithRef<"button"> & {
  icon?: IconName;
  pressed?: boolean;
  treatment?: "key" | "flat" | "pill";
};

export default function SocialButton({
  icon,
  pressed,
  treatment = "key",
  children,
  className = "",
  type = "button",
  ...props
}: Props) {
  return (
    <Surface
      {...props}
      as="button"
      type={type}
      surfaceRole={treatment}
      pressed={pressed}
      aria-pressed={pressed ?? props["aria-pressed"]}
      className={`rs-button ${className}`.trim()}
    >
      {icon && (
        <IconCap accent={pressed === true}>
          <Icon name={icon} />
        </IconCap>
      )}
      {children}
    </Surface>
  );
}
