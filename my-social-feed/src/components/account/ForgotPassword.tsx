"use client";

import type { FormEvent } from "react";
import Link from "next/link";
import { requestPasswordReset } from "@/lib/account";
import SocialButton from "@/components/social/SocialButton";
import { Well } from "@/components/softtouch/Well";
import AccountFrame from "./AccountFrame";
import Feedback from "./Feedback";
import useSubmission from "./useSubmission";

export default function ForgotPassword() {
  const { busy, error, success, run, setSuccess, setError } = useSubmission();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || success) return;
    const form = event.currentTarget;
    const email = form.querySelector<HTMLInputElement>('input[name="email"]');

    if (!email?.validity.valid) {
      setError("Enter a valid email address.");
      email?.focus();
      return;
    }

    void run(async () => {
      setSuccess(await requestPasswordReset(email.value.trim()));
    }, "We couldn’t send the request. Please try again.");
  }

  return (
    <AccountFrame title="Forgot your password?">
      {success ? (
        <Feedback success={success} />
      ) : (
        <form className="rs-stack rs-access-form" onSubmit={submit} noValidate>
          <p>Enter the email address you use for RadShift. We’ll send a link to reset your password.</p>
          <Well
            label="Email"
            name="email"
            type="email"
            placeholder="Email"
            autoComplete="email"
            required
            disabled={busy}
            aria-invalid={Boolean(error)}
          />
          <Feedback error={error} />
          <SocialButton
            className="rs-access-submit"
            type="submit"
            treatment="pill"
            aria-busy={busy}
            disabled={busy}
          >
            {busy ? "Sending…" : "Send reset link"}
          </SocialButton>
        </form>
      )}
      <footer className="rs-access-footer">
        <Link className="rs-link" href="/login">Back to Login</Link>
      </footer>
    </AccountFrame>
  );
}
