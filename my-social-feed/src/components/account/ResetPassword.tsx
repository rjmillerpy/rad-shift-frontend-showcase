"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import axios from "axios";
import { resetPassword } from "@/lib/account";
import { clearSignIn } from "@/lib/session";
import SocialButton from "@/components/social/SocialButton";
import AccountFrame from "./AccountFrame";
import PasswordField from "./PasswordField";
import Feedback from "./Feedback";
import useSubmission from "./useSubmission";
import { RESET_MESSAGE, saveLoginNotice } from "./helpers";

function ResetForm({ token }: { token: string | null }) {
  const router = useRouter();
  const [dead, setDead] = useState(!token);
  const { busy, error, success, run, setSuccess, setError } = useSubmission();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || dead || busy || success) return;
    const form = event.currentTarget;
    const password = String(new FormData(form).get("password") ?? "");

    if (!password) {
      setError("Enter a new password.");
      form.querySelector("input")?.focus();
      return;
    }

    void run(async () => {
      try {
        await resetPassword(token, password);
      } catch (reason: unknown) {
        if (axios.isAxiosError(reason)) {
          const status = reason.response?.status;
          const detail: unknown = reason.response?.data?.detail;
          if (
            status === 410 ||
            status === 404 ||
            (status === 400 && typeof detail === "string" &&
              /token|link|expired|already used|invalid reset/i.test(detail))
          ) {
            setDead(true);
          }
        }
        throw reason;
      }

      clearSignIn();
      setSuccess(RESET_MESSAGE);
      saveLoginNotice("reset");
      router.replace("/login");
    }, "We couldn’t reset your password. Please try again.");
  }

  return (
    <AccountFrame title="Reset password">
      {dead ? (
        <Feedback error={error || "This reset link is missing or no longer valid."} />
      ) : success ? (
        <Feedback success={success} />
      ) : (
        <form className="rs-stack rs-access-form" onSubmit={submit} noValidate>
          <p>This link lasts one hour and works once. Resetting your password signs you out on every device.</p>
          <PasswordField
            label="New password"
            autoComplete="new-password"
            disabled={busy}
          />
          <Feedback error={error} />
          <SocialButton
            type="submit"
            treatment="pill"
            className="rs-access-submit"
            disabled={busy}
            aria-busy={busy}
          >
            {busy ? "Resetting…" : "Reset password"}
          </SocialButton>
        </form>
      )}
      <footer className="rs-access-footer">
        {!success && (
          <Link className="rs-link" href="/forgot-password">
            Request another reset link
          </Link>
        )}
        <Link className="rs-link" href="/login">Back to Login</Link>
      </footer>
    </AccountFrame>
  );
}

export default function ResetPassword() {
  const token = useSearchParams().get("token");
  return <ResetForm key={token ?? ""} token={token} />;
}
