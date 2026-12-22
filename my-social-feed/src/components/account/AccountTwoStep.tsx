"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import QRCode from "qrcode";
import { Well } from "@/components/softtouch/Well";
import SocialButton from "@/components/social/SocialButton";
import {
  confirmTwoStep,
  getTwoStep,
  makeBackupCodes,
  startTwoStep,
  turnOffTwoStep,
  type TwoStepStatus,
} from "@/lib/twoStep";
import { SectionHeading } from "./AccountCredentials";
import Feedback from "./Feedback";
import PasswordField from "./PasswordField";
import { accountError } from "./helpers";
import useSubmission from "./useSubmission";

type Props = {
  onEnabled?: () => void;
};

type View =
  | { step: "idle" }
  | { step: "setup"; key: string; svg: string }
  | { step: "codes"; codes: string[] }
  | { step: "replace" }
  | { step: "off" };

function downloadCodes(text: string) {
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  try {
    link.href = url;
    link.download = "radshift-backup-codes.txt";
    link.hidden = true;
    document.body.appendChild(link);
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function BackupCodeList({
  codes,
  onDone,
}: {
  codes: string[];
  onDone: () => void;
}) {
  const { busy, error, success, run, setSuccess } = useSubmission();
  const text = codes.join("\n");

  function copy() {
    void run(async () => {
      await navigator.clipboard.writeText(text);
      setSuccess("Copied.");
    }, "We couldn’t copy the codes. Select them to copy them yourself.");
  }

  function download() {
    void run(async () => {
      downloadCodes(text);
      setSuccess("Your download has started.");
    }, "We couldn’t download the codes. Please try copying them.");
  }

  return (
    <div className="rs-stack">
      <p role="status">
        Save these somewhere safe. Each works once, if you lose your phone.
        You won&apos;t see them again.
      </p>
      <ul className="rs-two-step-codes" aria-label="Backup codes">
        {codes.map((code) => (
          <li key={code} className="keep-case">{code}</li>
        ))}
      </ul>
      <div className="rs-row rs-access-confirm">
        <SocialButton type="button" onClick={copy} disabled={busy}>
          Copy codes
        </SocialButton>
        <SocialButton type="button" onClick={download} disabled={busy}>
          Download codes
        </SocialButton>
      </div>
      <Feedback error={error} success={success} />
      <SocialButton
        type="button"
        treatment="pill"
        disabled={busy}
        onClick={onDone}
      >
        Done
      </SocialButton>
    </div>
  );
}

export default function AccountTwoStep({ onEnabled }: Props) {
  const heading = useId();
  const hint = useId();
  const [status, setStatus] = useState<TwoStepStatus | null>(null);
  const [loadError, setLoadError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [view, setView] = useState<View>({ step: "idle" });
  const { busy, error, success, run, setError, setSuccess } = useSubmission();

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const result = await getTwoStep();
        if (!cancelled) setStatus(result);
      } catch (reason: unknown) {
        if (!cancelled) {
          setLoadError(accountError(reason, "We couldn’t load two-step sign-in."));
        }
      }
    }

    void load();
    return () => { cancelled = true; };
  }, [attempt]);

  function changeView(next: View) {
    setError("");
    setSuccess("");
    setView(next);
  }

  function close() {
    changeView({ step: "idle" });
  }

  function showCodes(codes: string[]) {
    setStatus((current) => current && ({
      ...current,
      on: true,
      backup_codes_left: codes.length,
    }));
    changeView({ step: "codes", codes });
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !status || view.step === "codes") return;

    const form = event.currentTarget;
    const fields = new FormData(form);
    const password = String(fields.get("password") ?? "");
    const code = String(fields.get("code") ?? "").trim();

    setSuccess("");

    if (view.step !== "setup" && !password) {
      setError("Enter your current password.");
      form.querySelector<HTMLInputElement>('[name="password"]')?.focus();
      return;
    }

    if (view.step !== "idle" && !code) {
      setError(view.step === "setup"
        ? "Enter the code from your app."
        : "Enter a code from your app or a backup code.");
      form.querySelector<HTMLInputElement>('[name="code"]')?.focus();
      return;
    }

    if (view.step === "idle" && !status.on) {
      void run(async () => {
        const setup = await startTwoStep(password);
        const svg = await QRCode.toString(setup.setup_link, {
          type: "svg",
          margin: 1,
        });
        changeView({ step: "setup", key: setup.key, svg });
      }, "We couldn’t start setup. Please try again.");
      return;
    }

    if (view.step === "setup") {
      void run(async () => {
        const codes = await confirmTwoStep(code);
        showCodes(codes);
        onEnabled?.();
      }, "We couldn’t turn on two-step sign-in. Please try again.");
      return;
    }

    if (view.step === "replace") {
      void run(async () => {
        showCodes(await makeBackupCodes(password, code));
      }, "We couldn’t make new backup codes. Please try again.");
      return;
    }

    if (view.step === "off") {
      void run(async () => {
        const message = await turnOffTwoStep(password, code);
        setStatus({ ...status, on: false, backup_codes_left: 0 });
        close();
        setSuccess(message);
      }, "We couldn’t turn off two-step sign-in. Please try again.");
    }
  }

  const action = view.step === "setup"
    ? "Turn on"
    : view.step === "replace"
      ? "Make new backup codes"
      : view.step === "off"
        ? "Turn off"
        : "Set up";

  return (
    <section
      className="rs-access-section rs-account-data"
      aria-labelledby={heading}
    >
      <SectionHeading icon="settings" title="Two-step sign-in" id={heading} />

      {loadError ? (
        <>
          <Feedback error={loadError} />
          <SocialButton
            type="button"
            icon="refresh"
            onClick={() => {
              setLoadError("");
              setAttempt((value) => value + 1);
            }}
          >
            Try again
          </SocialButton>
        </>
      ) : !status ? (
        <p role="status">Loading two-step sign-in…</p>
      ) : view.step === "codes" ? (
        <BackupCodeList codes={view.codes} onDone={close} />
      ) : status.on && view.step === "idle" ? (
        <>
          <p>
            Two-step sign-in is on. Backup codes left: {status.backup_codes_left}.
          </p>
          {status.backup_codes_left <= 3 && (
            <p role="status"><strong>Running low: make new ones.</strong></p>
          )}
          <div className="rs-row rs-access-confirm">
            <SocialButton
              type="button"
              onClick={() => changeView({ step: "replace" })}
            >
              Make new backup codes
            </SocialButton>
            <SocialButton
              type="button"
              onClick={() => changeView({ step: "off" })}
            >
              Turn off
            </SocialButton>
          </div>
        </>
      ) : (
        <form
          key={view.step}
          className="rs-stack rs-access-form"
          onSubmit={submit}
          noValidate
        >
          {view.step === "idle" && (
            <div className="rs-access-field" id={hint}>
              <p>
                A code from an authenticator app, as well as your password,
                every time you sign in.
              </p>
              {status.required && <p><strong>Admin tools need this.</strong></p>}
            </div>
          )}

          {view.step === "setup" && (
            <>
              <p role="status">Scan this <span className="keep-case">QR</span> code with your authenticator app.</p>
              <div
                className="rs-two-step-qr"
                role="img"
                aria-label="QR code for your authenticator app"
                dangerouslySetInnerHTML={{ __html: view.svg }}
              />
              <div className="rs-access-field">
                <p>Can&apos;t scan it? Enter this key:</p>
                <code className="rs-two-step-key">
                  {view.key.match(/.{1,4}/g)?.join(" ")}
                </code>
              </div>
              <p id={hint}>Turning this on signs you out on every other device.</p>
            </>
          )}

          {view.step === "replace" && (
            <p id={hint}>Your old backup codes will stop working.</p>
          )}

          {view.step === "off" && (
            <div className="rs-access-field" id={hint}>
              <p>You’ll only need your password to sign in.</p>
              {status.required && (
                <p>
                  <strong>
                    Admin tools will close until you turn it on again.
                  </strong>
                </p>
              )}
            </div>
          )}

          {view.step !== "setup" && (
            <PasswordField
              label={view.step === "idle"
                ? "Password to turn on two-step sign-in"
                : "Password"}
              autoComplete="current-password"
              describedBy={hint}
              disabled={busy}
            />
          )}

          {view.step !== "idle" && (
            <Well
              label={view.step === "setup"
                ? "Code from the app"
                : "Code from the app or a backup code"}
              name="code"
              type="text"
              inputMode={view.step === "setup" ? "numeric" : "text"}
              autoComplete="one-time-code"
              autoCapitalize="none"
              spellCheck={false}
              aria-describedby={hint}
              required
              disabled={busy}
            />
          )}

          <Feedback error={error} success={success} />
          <div className="rs-row rs-access-confirm">
            <SocialButton
              type="submit"
              treatment={view.step === "off" ? undefined : "pill"}
              disabled={busy}
              aria-busy={busy}
            >
              {action}
            </SocialButton>
            {view.step !== "idle" && (
              <SocialButton type="button" disabled={busy} onClick={close}>
                Cancel
              </SocialButton>
            )}
          </div>
          {busy && (
            <span className="sr" role="status">
              {view.step === "idle" ? "Preparing setup…" : "Checking your code…"}
            </span>
          )}
        </form>
      )}
    </section>
  );
}
