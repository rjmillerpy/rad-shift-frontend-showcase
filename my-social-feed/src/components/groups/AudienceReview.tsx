"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import type { Audience } from "@/types/group";
import s from "@/components/learning/groupLearning.module.css";
import layout from "./chatLayout.module.css";

type Props = {
  chatId: number;
  children?: ReactNode;
  onCancel: () => void;
  onPublish: () => Promise<void>;
  cancelLabel?: string;
};

/** Mount only after an explicit review action. Never submit the parent form. */
export default function AudienceReview({
  chatId, children, onCancel, onPublish, cancelLabel = "keep editing",
}: Readonly<Props>) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const title = useId();
  const [audience, setAudience] = useState<Audience | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    const origin = document.activeElement;
    if (typeof el.showModal === "function") el.showModal();
    else el.setAttribute("open", "");
    heading.current?.focus();
    return () => {
      if (el.open && typeof el.close === "function") el.close();
      if (origin instanceof HTMLElement && origin.isConnected) origin.focus();
    };
  }, []);

  useEffect(() => {
    let active = true;
    setAudience(null);
    setError("");
    void (async () => {
      try {
        const { data } = await api.get<Audience>(`/groups/${chatId}/audience`);
        if (active) setAudience(data);
      } catch (e) {
        if (active) setError(errorDetail(e, "couldn’t check the audience."));
      }
    })();
    return () => { active = false; };
  }, [chatId, attempt]);

  async function publish() {
    if (!audience || sending.current) return;
    sending.current = true;
    setBusy(true);
    try {
      await onPublish();
    } catch (e) {
      setError(errorDetail(e, "couldn’t post."));
      sending.current = false;
      setBusy(false);
    }
  }

  return (
    <dialog ref={dialog} aria-labelledby={title}
      className={`surface ${s.tile} ${layout.room} ${layout.review}`} data-role="panel"
      onCancel={(e) => {
        e.preventDefault();
        if (!sending.current) onCancel();
      }}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        e.preventDefault();
        e.stopPropagation();
        if (!sending.current) onCancel();
      }}>
      <h2 id={title} ref={heading} tabIndex={-1}>review post</h2>
      {children}
      {!audience && !error && <p role="status">checking who’ll see it…</p>}
      {audience && <div className={layout.note}>
        <strong className="keep-case">{audience.chat}</strong>
        <p>{audience.members.toLocaleString("en-US")} {audience.members === 1 ? "person" : "people"}
          {" · "}{audience.notified.toLocaleString("en-US")} notified</p>
        <p>posting as <strong className="keep-case">{audience.author}</strong></p>
        <p>replies · {audience.replies}</p>
        <small>only people who chose all posts get notified.</small>
      </div>}
      {error && <p role="alert">{error}</p>}
      <div className={s.row}>
        {!audience && error && <button type="button"
          onClick={() => setAttempt((n) => n + 1)}>try again</button>}
        {audience && <button type="button" className={s.primary} disabled={busy}
          onClick={() => void publish()}>{busy ? "posting…" : "post announcement"}</button>}
        <button type="button" disabled={busy} onClick={onCancel}>{cancelLabel}</button>
      </div>
    </dialog>
  );
}
