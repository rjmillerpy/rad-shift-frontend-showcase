"use client";

import { useEffect, useRef, useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import type { Chat, Member } from "@/types/group";
import RulePicker from "./RulePicker";
import s from "@/components/learning/groupLearning.module.css";
import layout from "./chatLayout.module.css";
import { linkButton } from "./styles";

type Props = {
  chat: Chat;
  member: Member;
  onSaved: (on: boolean) => void;
};

export default function PosterControl({ chat, member, onSaved }: Readonly<Props>) {
  const [open, setOpen] = useState(false);
  const [rule, setRule] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const trigger = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const removing = !!member.poster;

  useEffect(() => {
    if (open) heading.current?.focus();
  }, [open]);

  if (chat.kind !== "announce" || chat.my_role !== "owner") return null;

  function close() {
    setOpen(false);
    setRule("");
    setError("");
    trigger.current?.focus();
  }

  async function save() {
    if (busy || (removing && !rule)) return;
    setBusy(true);
    setError("");
    try {
      await api.put(`/groups/${chat.id}/posters/${encodeURIComponent(member.username)}`,
        removing ? { on: false, rule } : { on: true });
      close();
      onSaved(!removing);
    } catch (e) {
      setError(errorDetail(e, "couldn’t change posting access."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div onKeyDown={(e) => {
      if (open && !busy && e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        close();
      }
    }}>
      <button type="button" ref={trigger} style={linkButton}
        aria-expanded={open} aria-disabled={busy}
        onClick={() => { if (!busy) { if (open) close(); else setOpen(true); } }}>
        {removing ? "remove poster" : "make poster"}
      </button>
      {open && <section className={`surface ${s.tile} ${s.form}`} data-role="panel">
        <small>owner only</small>
        <h3 ref={heading} tabIndex={-1}>
          <span className="keep-case">{member.username}</span> · posting access
        </h3>
        <p className={layout.note}>
          {member.role}{removing && " + poster"} → {member.role}{!removing && " + poster"}
          <br />their rank stays the same.
        </p>
        {removing && <RulePicker label="written rule" chatRules={chat.rules}
          value={rule} onChange={setRule} />}
        {error && <p role="alert">{error}</p>}
        <div className={s.row}>
          <button type="button" className={s.primary} disabled={busy || (removing && !rule)}
            onClick={() => void save()}>confirm change</button>
          <button type="button" disabled={busy} onClick={close}>cancel</button>
        </div>
      </section>}
    </div>
  );
}
