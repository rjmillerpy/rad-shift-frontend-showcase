import type { ReactNode } from "react";
import { Panel } from "@/components/softtouch/Panel";
import { IconCap } from "@/components/softtouch/IconCap";
import { Icon } from "@/components/softtouch/Icon";
import SocialButton from "./SocialButton";

type Props = {
  state: "loading" | "empty" | "error";
  title: string;
  children?: ReactNode;
  onRetry?: () => void;
};

export default function FeedState({ state, title, children, onRetry }: Props) {
  const icon = state === "loading" ? "loading" : state === "error" ? "warning" : "tray";

  return (
    <Panel
      className="rs-state"
      data-state={state}
      role={state === "error" ? "alert" : "status"}
      aria-live={state === "error" ? "assertive" : "polite"}
    >
      <IconCap><Icon name={icon} /></IconCap>
      <strong>{title}</strong>
      {children}
      {onRetry && (
        <SocialButton icon="refresh" onClick={onRetry}>Try again</SocialButton>
      )}
    </Panel>
  );
}
