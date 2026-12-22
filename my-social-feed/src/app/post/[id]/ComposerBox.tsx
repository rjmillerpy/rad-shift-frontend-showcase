"use client";

import type { ReactNode } from "react";
import { Panel } from "@/components/softtouch/Panel";
import { Well } from "@/components/softtouch/Well";
import { Icon } from "@/components/softtouch/Icon";
import SocialButton from "@/components/social/SocialButton";

type Props = {
  kind: string;
  title: string;
  accent: string;
  tint: string;
  value: string;
  onChange: (text: string) => void;
  placeholder: string;
  submitLabel: string;
  onSubmit: () => void;
  onClose: () => void;
  children?: ReactNode;
  afterInput?: ReactNode;
  busy?: boolean;
  error?: string;
};

export default function ComposerBox({
  kind, title, value, onChange, placeholder, submitLabel,
  onSubmit, onClose, children, afterInput, busy = false, error,
}: Readonly<Props>) {
  return (
    <Panel className="rs-compose" data-testid={`${kind}-composer`}>
      <div className="rs-row">
        <Icon name={kind === "quote" ? "quote" : "reply"} />
        <h4>{title}</h4>
      </div>

      {children}

      <Well
        as="textarea"
        data-testid={`${kind}-input`}
        aria-label={title}
        className={kind === "reply" ? "keep-case" : undefined}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        autoFocus
        rows={4}
        disabled={busy}
      />

      {afterInput}

      {error && (
        <p role="alert" className="rs-error">
          <Icon name="warning" />
          {error}
        </p>
      )}

      <div className="rs-row">
        <SocialButton
          className="rs-main"
          treatment="pill"
          data-testid={`${kind}-submit`}
          onClick={onSubmit}
          disabled={busy}
          aria-busy={busy}
        >
          {submitLabel}
        </SocialButton>
        <SocialButton treatment="flat" onClick={onClose}>
          Cancel
        </SocialButton>
      </div>
    </Panel>
  );
}
