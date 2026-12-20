"use client";
import React from "react";
import SocialButton from "@/components/social/SocialButton";
import { TOOLBAR } from "./constants";

type Props = {
  onInsert: (text: string, wrap: boolean) => void;
};

export default function EditorToolbar({ onInsert }: Props) {
  const insert = (cmd: string) => {
    if (cmd === "a") onInsert('<a href="">', false);
    else if (cmd === "img") onInsert('<img src="" alt="" />', false);
    else if (cmd === "hr") onInsert("<hr />", false);
    else if (cmd === "ul") onInsert("<ul>\n  <li></li>\n</ul>", false);
    else onInsert(cmd, true);
  };

  return (
    <div className="rs-row rs-blog-toolbar">
      {TOOLBAR.map((btn) => (
        <SocialButton
          key={btn.cmd}
          className="rs-quiet"
          data-testid={`toolbar-${btn.cmd}`}
          title={btn.label}
          onClick={() => insert(btn.cmd)}
        >
          <span className="rs-blog-tool-icon" style={btn.style}>{btn.icon}</span>
          <span>{btn.label}</span>
        </SocialButton>
      ))}
    </div>
  );
}
