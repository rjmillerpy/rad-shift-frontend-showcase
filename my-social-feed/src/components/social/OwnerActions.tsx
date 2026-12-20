"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import SocialButton from "./SocialButton";
import { Surface } from "@/components/softtouch/Surface";

type Props = {
  subject: "post" | "reply" | "draft" | "blog post";
  onDelete: () => Promise<void>;
  children: ReactNode;
};

export default function OwnerActions({ subject, onDelete, children }: Props) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const locked = useRef(false);
  const root = useRef<HTMLDivElement>(null);
  const restoreFocus = useRef(false);
  const questionId = useId();
  const warningId = useId();

  useEffect(() => {
    if (confirming) {
      root.current?.querySelector<HTMLButtonElement>("[data-keep]")?.focus();
    } else if (restoreFocus.current) {
      root.current?.querySelector<HTMLButtonElement>("[data-delete]")?.focus();
      restoreFocus.current = false;
    }
  }, [confirming]);

  function cancel() {
    if (locked.current) return;
    restoreFocus.current = true;
    setError("");
    setConfirming(false);
  }

  async function remove() {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");

    try {
      await onDelete();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Couldn’t delete this item.");
      locked.current = false;
      setBusy(false);
    }
  }

  return (
    <div
      className="rs-owner"
      ref={root}
      onKeyDown={(event) => {
        if (confirming && event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          cancel();
        }
      }}
    >
      {confirming ? (
        <Surface
          surfaceRole="well"
          className="rs-inset rs-delete-check"
          role="group"
          aria-labelledby={questionId}
          aria-describedby={warningId}
        >
          <strong id={questionId}>Delete this {subject}?</strong>
          <p id={warningId}>
            {subject === "draft"
              ? "This draft will be permanently deleted."
              : `This ${subject} will disappear everywhere.`}
            {" "}This cannot be undone.
          </p>
          <div className="rs-row">
            <SocialButton
              data-keep=""
              disabled={busy}
              onClick={cancel}
              aria-describedby={warningId}
            >
              Cancel
            </SocialButton>
            <SocialButton
              treatment="flat"
              disabled={busy}
              aria-busy={busy}
              aria-describedby={warningId}
              onClick={() => void remove()}
            >
              {busy ? "Deleting…" : `Delete ${subject}`}
            </SocialButton>
          </div>
          {error && <p className="rs-error" role="alert">{error}</p>}
        </Surface>
      ) : (
        <div className="rs-row" role="group" aria-label={`Manage ${subject}`}>
          {children}
          <SocialButton
            treatment="flat"
            className="rs-quiet"
            data-delete=""
            onClick={() => setConfirming(true)}
          >
            Delete
          </SocialButton>
        </div>
      )}
    </div>
  );
}
