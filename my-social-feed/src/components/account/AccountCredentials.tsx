"use client";

import { useId, useState, type FormEvent } from "react";
import {
  changePassword,
  requestEmailChange,
  type Account,
} from "@/lib/account";
import { Well } from "@/components/softtouch/Well";
import { IconCap } from "@/components/softtouch/IconCap";
import { Icon, type IconName } from "@/components/softtouch/Icon";
import SocialButton from "@/components/social/SocialButton";
import PasswordField from "./PasswordField";
import Feedback from "./Feedback";
import useSubmission from "./useSubmission";

type Props = {
  account: Account;
  onPasswordChanged: () => void;
};

export function SectionHeading({
  icon,
  title,
  id,
}: {
  icon: IconName;
  title: string;
  id: string;
}) {
  return (
    <h2 className="rs-access-section-title" id={id}>
      <IconCap><Icon name={icon} /></IconCap>
      <span>{title}</span>
    </h2>
  );
}

function EmailSection({ account }: { account: Account }) {
  const heading = useId();
  const formId = useId();
  const [open, setOpen] = useState(false);
  const { busy, error, success, run, setError, setSuccess } = useSubmission();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const email = String(fields.get("email") ?? "").trim();
    const password = String(fields.get("password") ?? "");

    if (!form.checkValidity()) {
      setError(!email || !form.querySelector<HTMLInputElement>('[name="email"]')?.validity.valid
        ? "Enter a valid new email address."
        : "Enter your current password.");
      form.querySelector<HTMLInputElement>("input:invalid")?.focus();
      return;
    }

    void run(async () => {
      const message = await requestEmailChange(email, password);
      form.reset();
      setSuccess(message);
      setOpen(false);
    }, "We couldn’t send the confirmation link. Please try again.");
  }

  return (
    <section className="rs-access-section" aria-labelledby={heading}>
      <SectionHeading icon="mail" title="Email address" id={heading} />
      <div className="rs-row rs-between">
        <div className="rs-grow">
          <p className="rs-access-address">{account.email ? <span className="keep-case">{account.email}</span> : "No email address set"}</p>
          {account.email && !account.email_verified && (
            <p className="rs-small">Waiting for verification</p>
          )}
        </div>
        <SocialButton
          aria-expanded={open}
          aria-controls={formId}
          disabled={busy}
          onClick={() => {
            setOpen(!open);
            setError("");
            setSuccess("");
          }}
        >
          {open ? "Cancel" : "Change email"}
        </SocialButton>
      </div>
      {open && (
        <form
          id={formId}
          className="rs-stack rs-access-form"
          onSubmit={submit}
          noValidate
        >
          <p>We’ll send a link to the new address. Your email stays the same until you open it.</p>
          <Well
            label="New email address"
            name="email"
            type="email"
            placeholder="Email"
            autoComplete="email"
            required
            disabled={busy}
          />
          <PasswordField
            label="Current password"
            autoComplete="current-password"
            disabled={busy}
          />
          <Feedback error={error} />
          <SocialButton type="submit" treatment="pill" disabled={busy} aria-busy={busy}>
            {busy ? "Sending…" : "Send confirmation link"}
          </SocialButton>
        </form>
      )}
      <Feedback success={success} />
    </section>
  );
}

function PasswordSection({ onPasswordChanged }: Pick<Props, "onPasswordChanged">) {
  const heading = useId();
  const hint = useId();
  const [revision, setRevision] = useState(0);
  const { busy, error, success, run, setError, setSuccess } = useSubmission();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const current = String(fields.get("current_password") ?? "");
    const next = String(fields.get("new_password") ?? "");

    if (!current || !next) {
      setError("Enter your current password and a new password.");
      form.querySelector<HTMLInputElement>("input:invalid")?.focus();
      return;
    }

    void run(async () => {
      await changePassword(current, next);
      form.reset();
      setRevision((value) => value + 1);
      onPasswordChanged();
      setSuccess("Password changed. Your other devices have been signed out.");
    }, "We couldn’t change your password. Please try again.");
  }

  return (
    <section className="rs-access-section" aria-labelledby={heading}>
      <SectionHeading icon="settings" title="Password" id={heading} />
      <p id={hint}>Changing your password signs out your other devices. You’ll stay signed in here.</p>
      <form
        key={revision}
        className="rs-stack rs-access-form"
        onSubmit={submit}
        noValidate
      >
        <PasswordField
          label="Current password"
          name="current_password"
          autoComplete="current-password"
          disabled={busy}
        />
        <PasswordField
          label="New password"
          name="new_password"
          autoComplete="new-password"
          describedBy={hint}
          disabled={busy}
        />
        <Feedback error={error} success={success} />
        <SocialButton type="submit" treatment="pill" disabled={busy} aria-busy={busy}>
          {busy ? "Changing…" : "Change password"}
        </SocialButton>
      </form>
    </section>
  );
}

export default function AccountCredentials({ account, onPasswordChanged }: Props) {
  return (
    <>
      <EmailSection account={account} />
      <PasswordSection onPasswordChanged={onPasswordChanged} />
    </>
  );
}
