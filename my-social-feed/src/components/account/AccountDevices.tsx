"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { endSignIn, signOutEverywhere, type SignIn } from "@/lib/account";
import { IconCap } from "@/components/softtouch/IconCap";
import { Icon } from "@/components/softtouch/Icon";
import SocialButton from "@/components/social/SocialButton";
import Feedback from "./Feedback";
import useSubmission from "./useSubmission";

type Props = {
  devices: SignIn[];
  onRemove: (id: number) => void;
};

function lastUsed(timestamp: number, now: number): string {
  const seconds = Math.max(0, Math.floor(now / 1000 - timestamp));
  if (seconds < 60) return "just now";

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;

  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? "" : "s"} ago`;

  return `on ${new Date(timestamp * 1000).toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  })}`;
}

function Device({
  device,
  now,
  onRemove,
}: {
  device: SignIn;
  now: number;
  onRemove: (id: number) => void;
}) {
  const { busy, error, run } = useSubmission();

  function signOut() {
    if (device.current || busy) return;
    void run(async () => {
      await endSignIn(device.id);
      onRemove(device.id);
    }, "We couldn’t sign out this device. Please try again.");
  }

  return (
    <li className="rs-access-device">
      <div className="rs-row rs-between">
        <div className="rs-grow">
          <strong className="keep-case">{device.device}</strong>
          <p className="rs-small">
            Last used{" "}
            <time dateTime={new Date(device.last_used_at * 1000).toISOString()}>
              {lastUsed(device.last_used_at, now)}
            </time>
          </p>
        </div>
        {device.current ? (
          <span className="rs-device-current">
            <IconCap><Icon name="check" /></IconCap>
            This device
          </span>
        ) : (
          <SocialButton
            onClick={signOut}
            disabled={busy}
            aria-busy={busy}
            aria-label={`Sign out ${device.device}`}
          >
            {busy ? "Signing out…" : "Sign out"}
          </SocialButton>
        )}
      </div>
      <Feedback error={error} />
    </li>
  );
}

function Everywhere() {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const { busy, error, run, setError } = useSubmission();
  const cancel = useRef<HTMLButtonElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);

  useEffect(() => {
    if (confirming) cancel.current?.focus({ preventScroll: true });
    else if (restoreFocus.current) trigger.current?.focus({ preventScroll: true });
  }, [confirming]);

  function confirm() {
    if (!confirming || busy || leaving) return;

    void run(async () => {
      await signOutEverywhere();
      setLeaving(true);
      router.replace("/login");
    }, "We couldn’t sign you out everywhere. Please try again.");
  }

  return (
    <section className="rs-access-section" aria-label="Sign out everywhere">
      {confirming ? (
        <div className="rs-stack">
          <p role="status">
            Sign out of every device, including this one? You’ll need your password to log back in.
          </p>
          <Feedback error={error} />
          <div className="rs-row rs-access-confirm">
            <SocialButton
              ref={cancel}
              disabled={busy || leaving}
              onClick={() => {
                restoreFocus.current = true;
                setConfirming(false);
                setError("");
              }}
            >
              Cancel
            </SocialButton>
            <SocialButton
              treatment="pill"
              disabled={busy || leaving}
              aria-busy={busy || leaving}
              onClick={confirm}
            >
              {busy || leaving ? "Signing out…" : "Confirm sign out"}
            </SocialButton>
          </div>
        </div>
      ) : (
        <SocialButton ref={trigger} onClick={() => setConfirming(true)}>
          Sign out everywhere
        </SocialButton>
      )}
    </section>
  );
}

export default function AccountDevices({ devices, onRemove }: Props) {
  const heading = useId();
  const [now, setNow] = useState(() => Date.now());
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <>
      <section className="rs-access-section" aria-labelledby={heading}>
        <h2 className="rs-access-section-title" id={heading}>
          <IconCap><Icon name="person" /></IconCap>
          <span>Where you’re signed in</span>
        </h2>
        {devices.length > 0 ? (
          <ul className="rs-access-devices">
            {devices.map((device) => (
              <Device
                key={device.id}
                device={device}
                now={now}
                onRemove={(id) => {
                  onRemove(id);
                  setNotice(`Signed out ${device.device}.`);
                }}
              />
            ))}
          </ul>
        ) : (
          <p>No active devices to show.</p>
        )}
        <Feedback success={notice} />
      </section>
      <Everywhere />
    </>
  );
}
