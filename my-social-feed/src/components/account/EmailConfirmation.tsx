"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import api from "@/lib/api";
import { confirmEmail } from "@/lib/account";
import AccountFrame from "./AccountFrame";
import Feedback from "./Feedback";
import { accountError } from "./helpers";

type Mode = "verify" | "change";

type Result = {
  success?: string;
  error?: string;
};

function Confirmation({
  mode,
  token,
}: {
  mode: Mode;
  token: string | null;
}) {
  const verify = mode === "verify";
  const [result, setResult] = useState<Result | null>(null);
  const request = useRef<Promise<string> | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;

    // React Strict Mode replays effects. A single-use link gets one request.
    request.current ??= verify
      ? api.get("/auth/verify", { params: { token } }).then(
          (response) => String(response.data.message),
        )
      : confirmEmail(token);

    void request.current.then(
      (message) => {
        if (cancelled) return;
        localStorage.setItem("email_verified", "true");
        setResult({ success: message });
      },
      (error: unknown) => {
        if (cancelled) return;
        const fallback = verify
          ? "Verification failed. The link may be invalid or expired."
          : "We couldn’t confirm your email. The link may be invalid or expired.";
        setResult({
          error: accountError(error, fallback, verify ? fallback : undefined),
        });
      },
    );

    return () => { cancelled = true; };
  }, [token, verify]);

  const outcome = token
    ? result
    : {
        error: verify
          ? "No verification token provided."
          : "No email confirmation token provided.",
      };

  return (
    <AccountFrame title={verify ? "Email Verification" : "Confirm email"}>
      <div className="rs-stack rs-access-result">
        {outcome === null ? (
          <p role="status">
            {verify ? "Verifying your email..." : "Confirming your new email…"}
          </p>
        ) : (
          <>
            <Feedback error={outcome.error} success={outcome.success} />
            <div className="rs-row">
              {verify ? (
                <Link className="rs-link" href="/login">
                  {outcome.error ? "Back to Login" : "Go to Login"}
                </Link>
              ) : (
                <Link className="rs-link" href="/settings/account">
                  {outcome.error ? "Request another link in Account" : "Go to Account"}
                </Link>
              )}
            </div>
          </>
        )}
      </div>
    </AccountFrame>
  );
}

export default function EmailConfirmation({ mode }: { mode: Mode }) {
  const token = useSearchParams().get("token");
  return <Confirmation key={`${mode}:${token ?? ""}`} mode={mode} token={token} />;
}
