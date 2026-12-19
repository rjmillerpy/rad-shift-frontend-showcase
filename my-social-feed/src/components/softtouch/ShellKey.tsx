import type { ComponentPropsWithRef, ReactNode } from "react";
import { Icon, type IconName } from "./Icon";
import { IconCap } from "./IconCap";
import { Key } from "./Key";

export interface ShellKeyProps extends ComponentPropsWithRef<"button"> {
  icon: IconName;
  label: string;
  caption?: ReactNode;
  selected?: boolean;
  accent?: boolean;
  unread?: boolean;
  artwork?: ReactNode;
}

export function ShellKey({
  icon,
  label,
  caption = label,
  selected = false,
  accent = false,
  unread = false,
  artwork,
  className = "",
  ...props
}: ShellKeyProps) {
  return (
    <Key
      {...props}
      className={`st-shell-key navkey ${className}`.trim()}
      aria-label={label}
      title={props.title ?? label}
      pressed={selected}
    >
      <IconCap accent={accent}>
        {artwork ?? <Icon name={icon} />}
      </IconCap>
      {caption != null && (
        <span className="st-shell-caption" aria-hidden="true">
          {caption}
        </span>
      )}
      {unread && <span className="led coral" aria-hidden="true" />}
    </Key>
  );
}
