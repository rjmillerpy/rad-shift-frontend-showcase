"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import api from "@/lib/api";
import { storeSignIn } from "@/lib/session";
import { loginWithCode, type LoginResult } from "@/lib/twoStep";
import { Well } from "@/components/softtouch/Well";
import SocialButton from "@/components/social/SocialButton";
import AccountFrame from "@/components/account/AccountFrame";
import PasswordField from "@/components/account/PasswordField";
import Feedback from "@/components/account/Feedback";
import useSubmission from "@/components/account/useSubmission";
import {
  accountError,
  deletionNotice,
  safeRedirect,
  saveLoginNotice,
  saveWelcomeNotice,
  SIGNUP_MESSAGE,
  takeLoginNotice,
  withRedirect,
} from "@/components/account/helpers";

type AuthFormProps = {
  mode: "login" | "signup";
};

export default function AuthForm({ mode }: AuthFormProps) {
  const login = mode === "login";
  const title = login ? "Login" : "Sign Up";
  const router = useRouter();
  const params = useSearchParams();
  const redirect = safeRedirect(params.get("redirect"));
  const loginPath = withRedirect("/login", redirect);
  const birthHint = useId();
  const birthError = useId();
  const codeHint = useId();
  const [secondStepPass, setSecondStepPass] = useState("");
  const [dateError, setDateError] = useState("");
  const [notice, setNotice] = useState("");
  const [deletion, setDeletion] = useState("");
  const deleted = login ? params.get("deleted") : null;
  const [leaving, setLeaving] = useState(false);
  const submission = useSubmission();
  const disabled = submission.busy || leaving;
  const noticeRead = useRef(false);

  useEffect(() => {
    // Use the visitor’s local date without a server/client timezone mismatch.
    setDeletion(deletionNotice(deleted));
  }, [deleted]);

  useEffect(() => {
    if (!login || noticeRead.current) return;
    noticeRead.current = true;
    const message = takeLoginNotice();
    if (message) setNotice(message);
  }, [login]);

  function finishLogin(result: LoginResult) {
    storeSignIn(result.access_token, result.email_verified !== false);
    saveWelcomeNotice(result.deletion_cancelled === true);
    setLeaving(true);
    router.push(redirect ?? "/");
  }

  function returnToPassword() {
    setSecondStepPass("");
    submission.setError("");
    submission.setSuccess("");
  }

  function submitCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || !secondStepPass) return;

    const form = event.currentTarget;
    const code = String(new FormData(form).get("code") ?? "").trim();

    if (!code) {
      submission.setError("Enter a code from your app or a backup code.");
      form.querySelector("input")?.focus();
      return;
    }

    void submission.run(async () => {
      try {
        const result = await loginWithCode(secondStepPass, code);
        finishLogin(result);
      } catch (reason: unknown) {
        const message = accountError(reason, "");
        if (message.startsWith("That took too long")) {
          setSecondStepPass("");
        }
        throw reason;
      }
    }, "We couldn’t check your code. Please try again.");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled) return;

    const form = event.currentTarget;
    const fields = new FormData(form);
    const birthdate = String(fields.get("birthdate") ?? "");

    setNotice("");
    setDateError("");
    submission.setError("");

    if (!login && !birthdate) {
      setDateError("Enter your birthdate: RadShift is for people 13 and over.");
      form.querySelector<HTMLInputElement>('[name="birthdate"]')?.focus();
      return;
    }

    if (!form.checkValidity()) {
      const invalid = form.querySelector<HTMLInputElement>("input:invalid");
      submission.setError(
        invalid?.type === "email"
          ? "Enter a valid email address."
          : invalid?.type === "date"
            ? "Enter a valid birthdate that isn’t in the future."
            : "Enter your username and password.",
      );
      invalid?.focus();
      return;
    }

    const body: Record<string, string> = {
      username: String(fields.get("username")),
      password: String(fields.get("password")),
    };

    if (!login) {
      body.email = String(fields.get("email"));
      body.birthdate = birthdate;
    }

    void submission.run(async () => {
      if (login) {
        const { data } = await api.post<LoginResult>("/auth/login", body);
        if (data.second_step_pass) {
          setSecondStepPass(data.second_step_pass);
          return;
        }
        finishLogin(data);
      } else {
        await api.post("/auth/signup", body);
        submission.setSuccess(SIGNUP_MESSAGE);
        saveLoginNotice("signup");
        setLeaving(true);
        router.push(loginPath);
      }
    }, login
      ? "Login failed. Check credentials."
      : "Signup failed. Try a different username or email.");
  }

  if (login && secondStepPass) {
    return (
      <AccountFrame title="Enter your code" entrance>
        <p>Open your authenticator app and enter the 6-digit code for RadShift.</p>
        <form
          key="code"
          className="rs-stack rs-access-form rs-account-data"
          onSubmit={submitCode}
          noValidate
        >
          <div className="rs-access-field">
            <Well
              label="Code"
              name="code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoCapitalize="none"
              spellCheck={false}
              aria-describedby={codeHint}
              autoFocus
              required
              disabled={disabled}
            />
            <p className="rs-small" id={codeHint}>
              Lost your phone? Enter one of your backup codes instead.
            </p>
          </div>
          <Feedback error={submission.error} />
          <SocialButton
            type="submit"
            treatment="pill"
            className="rs-access-submit"
            disabled={disabled}
            aria-busy={disabled}
          >
            Continue
          </SocialButton>
          <SocialButton
            type="button"
            disabled={disabled}
            onClick={returnToPassword}
          >
            Use a different account
          </SocialButton>
          {submission.busy && (
            <span className="sr" role="status">Checking your code…</span>
          )}
        </form>
      </AccountFrame>
    );
  }

  return (
    <AccountFrame title={title} entrance>
      {deletion ? (
        <p className="rs-access-deletion-notice" role="status">
          {deletion}
        </p>
      ) : (
        notice && <Feedback success={notice} />
      )}
      <form className="rs-stack rs-access-form" onSubmit={submit} noValidate>
        <Well
          label="Username"
          name="username"
          type="text"
          placeholder="Username"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          required
          disabled={disabled}
        />
        {!login && (
          <>
            <Well
              label="Email"
              name="email"
              type="email"
              placeholder="Email"
              autoComplete="email"
              required
              disabled={disabled}
            />
            <div className="rs-access-field">
              <Well
                label="Birthdate"
                name="birthdate"
                type="date"
                autoComplete="bday"
                max={new Date().toISOString().slice(0, 10)}
                required
                disabled={disabled}
                aria-invalid={Boolean(dateError)}
                aria-describedby={dateError ? `${birthHint} ${birthError}` : birthHint}
                onChange={() => setDateError("")}
              />
              <p className="rs-small" id={birthHint}>
                Others see only an age range, never this date. You must be 13 or older; 18+ for anything with strangers.
              </p>
              <Feedback id={birthError} error={dateError} />
            </div>
          </>
        )}
        <PasswordField
          autoComplete={login ? "current-password" : "new-password"}
          disabled={disabled}
        />
        {login && (
          <Link className="rs-link rs-access-forgot" href="/forgot-password">
            Forgot your password?
          </Link>
        )}
        <Feedback error={submission.error} success={submission.success} />
        <SocialButton
          type="submit"
          treatment="pill"
          className="rs-access-submit"
          disabled={disabled}
          aria-busy={disabled}
        >
          {title}
        </SocialButton>
        {submission.busy && (
          <span className="sr" role="status">
            {login ? "Logging in…" : "Creating your account…"}
          </span>
        )}
      </form>
      <footer className="rs-access-footer">
        <span>{login ? "New to RadShift?" : "Already have an account?"}</span>
        <Link
          className="rs-link"
          href={login ? withRedirect("/signup", redirect) : loginPath}
        >
          {login ? "Sign Up" : "Login"}
        </Link>
      </footer>
    </AccountFrame>
  );
}
