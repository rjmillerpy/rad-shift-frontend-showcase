"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type RefObject,
} from "react";
import { useRouter } from "next/navigation";
import { deleteAccount, downloadAccountData } from "@/lib/accountData";
import SocialButton from "@/components/social/SocialButton";
import { SectionHeading } from "./AccountCredentials";
import PasswordField from "./PasswordField";
import Feedback from "./Feedback";
import useSubmission from "./useSubmission";

type DownloadProps = {
  username: string;
  sectionRef: RefObject<HTMLElement | null>;
};

function DownloadSection({ username, sectionRef }: DownloadProps) {
  const heading = useId();
  const hint = useId();
  const [revision, setRevision] = useState(0);
  const { busy, error, success, run, setError, setSuccess } = useSubmission();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;

    const form = event.currentTarget;
    const password = String(new FormData(form).get("password") ?? "");

    if (!password) {
      setSuccess("");
      setError("Enter your current password.");
      form.querySelector("input")?.focus();
      return;
    }

    void run(async () => {
      await downloadAccountData(password, username);
      form.reset();
      setRevision((value) => value + 1);
      setSuccess("Your download has started.");
    }, "We couldn’t download your data. Please try again.");
  }

  return (
    <section
      ref={sectionRef}
      tabIndex={-1}
      className="rs-access-section rs-account-data"
      aria-labelledby={heading}
    >
      <SectionHeading icon="settings" title="Download your data" id={heading} />
      <p id={hint}>
        A zip of your account, posts, blog posts, messages&apos; details, follows,
        reactions and settings. Your password and message keys are left out.
      </p>
      <form
        className="rs-stack rs-access-form"
        onSubmit={submit}
        noValidate
      >
        <PasswordField
          key={revision}
          label="Password to download your data"
          autoComplete="current-password"
          describedBy={hint}
          disabled={busy}
        />
        <Feedback error={error} success={success} />
        <SocialButton
          type="submit"
          treatment="pill"
          disabled={busy}
          aria-busy={busy}
        >
          {busy ? "Preparing your download…" : "Download my data"}
        </SocialButton>
        {busy && (
          <span className="sr" role="status">
            Preparing your download…
          </span>
        )}
      </form>
    </section>
  );
}

function DeleteSection({ onDownload }: { onDownload: () => void }) {
  const router = useRouter();
  const heading = useId();
  const hint = useId();
  const [confirming, setConfirming] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const { busy, error, run, setError } = useSubmission();
  const form = useRef<HTMLFormElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const disabled = busy || leaving;

  useEffect(() => {
    if (confirming) cancel.current?.focus({ preventScroll: true });
    else if (restoreFocus.current) trigger.current?.focus({ preventScroll: true });
  }, [confirming]);

  function getPassword(): string {
    if (!form.current) return "";

    const password = String(new FormData(form.current).get("password") ?? "");
    if (!password) {
      setError("Enter your current password.");
      form.current.querySelector("input")?.focus();
    }
    return password;
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (disabled || confirming || !getPassword()) return;

    setError("");
    setConfirming(true);
  }

  function confirm() {
    if (!confirming || disabled) return;
    const password = getPassword();
    if (!password) return;

    void run(async () => {
      const eraseAt = await deleteAccount(password);
      setLeaving(true);
      form.current?.reset();
      router.replace(`/login?deleted=${eraseAt}`);
    }, "We couldn’t delete your account. Please try again.");
  }

  return (
    <section
      className="rs-access-section rs-account-data"
      aria-labelledby={heading}
    >
      <SectionHeading icon="warning" title="Delete your account" id={heading} />
      <p id={hint}>
        You&apos;re signed out everywhere and your profile and posts are hidden
        at once. After 30 days everything is erased: posts, blog posts, messages,
        follows and reactions. Signing in before then keeps your account.
      </p>
      <div>
        <SocialButton type="button" onClick={onDownload} disabled={disabled}>
          Download your data first
        </SocialButton>
      </div>
      <form
        ref={form}
        className="rs-stack rs-access-form"
        onSubmit={submit}
        noValidate
      >
        <PasswordField
          label="Password to delete your account"
          autoComplete="current-password"
          describedBy={hint}
          disabled={disabled}
        />
        {confirming ? (
          <div className="rs-stack">
            <p role="status">
              Delete your account? You’ll be signed out everywhere. You have
              30 days to sign back in and keep your account.
            </p>
            <Feedback error={error} />
            <div className="rs-row rs-access-confirm">
              <SocialButton
                ref={cancel}
                type="button"
                disabled={disabled}
                onClick={() => {
                  restoreFocus.current = true;
                  setConfirming(false);
                  setError("");
                }}
              >
                Cancel
              </SocialButton>
              <SocialButton
                type="button"
                treatment="pill"
                disabled={disabled}
                aria-busy={disabled}
                onClick={confirm}
              >
                {disabled ? "Deleting…" : "Yes, delete my account"}
              </SocialButton>
            </div>
          </div>
        ) : (
          <>
            <Feedback error={error} />
            <SocialButton ref={trigger} type="submit" disabled={disabled}>
              Delete my account
            </SocialButton>
          </>
        )}
      </form>
    </section>
  );
}

export default function AccountData({ username }: { username: string }) {
  const download = useRef<HTMLElement>(null);

  return (
    <>
      <DownloadSection username={username} sectionRef={download} />
      <DeleteSection onDownload={() => download.current?.focus()} />
    </>
  );
}
