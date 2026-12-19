"use client";

import { useId, useState } from "react";
import { Well } from "@/components/softtouch/Well";
import SocialButton from "@/components/social/SocialButton";

type Props = {
  name?: string;
  label?: string;
  autoComplete: "current-password" | "new-password";
  disabled?: boolean;
  describedBy?: string;
};

export default function PasswordField({
  name = "password",
  label = "Password",
  autoComplete,
  disabled = false,
  describedBy,
}: Props) {
  const id = useId();
  const [visible, setVisible] = useState(false);

  return (
    <div className="st-field-label rs-password-field">
      <label htmlFor={id}>{label}</label>
      <div className="rs-password-row">
        <Well
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          placeholder="Password"
          autoComplete={autoComplete}
          required
          disabled={disabled}
          aria-describedby={describedBy}
        />
        <SocialButton
          className="rs-password-toggle"
          aria-controls={id}
          aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
          disabled={disabled}
          onClick={() => setVisible((value) => !value)}
        >
          {visible ? "Hide" : "Show"}
        </SocialButton>
      </div>
    </div>
  );
}
