"use client";

import { useState, type ReactNode } from "react";
import { Surface } from "@/components/softtouch/Surface";
import { Icon } from "@/components/softtouch/Icon";
import SocialButton from "./SocialButton";
import { WarningLabel } from "@/components/feedMode/BriefText";

type Props = {
  warning?: string | null;
  children: ReactNode;
};

export default function PostCover({ warning, children }: Props) {
  const [revealed, setRevealed] = useState(false);

  if (!warning || revealed) return <>{children}</>;

  return (
    <Surface surfaceRole="well" className="rs-inset" role="note">
      <div className="rs-row">
        <Icon name="warning" />
        <span className="rs-grow"><WarningLabel warning={warning} /></span>
      </div>
      <div className="rs-row">
        <SocialButton onClick={() => setRevealed(true)}>Show post</SocialButton>
      </div>
    </Surface>
  );
}
