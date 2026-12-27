"use client";

import { useEffect, useId, useRef, useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import type { Widget } from "@/types/group";
import s from "@/components/learning/groupLearning.module.css";
import layout from "../chatLayout.module.css";

const kinds = [
  ["list", "shared list", "add things and tick them off together."],
  ["tally", "tally", "keep counters everyone can change."],
  ["note", "shared note", "leave a short note anyone can edit."],
] as const;

type Props = {
  chatId: number;
  onAdded: (widget: Widget) => void;
  onCancel: () => void;
};

export default function WidgetCatalog({ chatId, onAdded, onCancel }: Readonly<Props>) {
  const [kind, setKind] = useState<Widget["kind"]>("list");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const group = useId();
  useEffect(() => { heading.current?.focus(); }, []);

  async function add() {
    if (!name.trim() || busy) return;
    setBusy(true);
    setError("");
    try {
      const { data } = await api.post<Widget>(`/groups/${chatId}/widgets`, {
        kind, name: name.trim(),
      });
      onAdded(data);
    } catch (e) {
      setError(errorDetail(e, "couldn’t add this widget.").toLowerCase());
    } finally {
      setBusy(false);
    }
  }

  return <form className={s.form} aria-label="add a widget"
    onSubmit={(e) => { e.preventDefault(); void add(); }}>
    <h3 tabIndex={-1} ref={heading}>add a widget</h3>
    <fieldset className={layout.fields} disabled={busy}>
      <legend>choose one</legend>
      {kinds.map(([value, title, hint]) => <label key={value}
        className={`surface ${s.choice}`} data-role="button">
        <input type="radio" name={group} aria-label={title} checked={kind === value}
          onChange={() => setKind(value)} />
        <span><strong>{title}</strong><br /><small>{hint}</small></span>
      </label>)}
    </fieldset>
    <label>name<input required maxLength={40} disabled={busy} value={name}
      onChange={(e) => setName(e.target.value)} /></label>
    <p>one copy for this chat. everyone who can post can edit it.</p>
    <div className={s.row}>
      <button className={s.primary} disabled={busy || !name.trim()}>add to chat</button>
      <button type="button" disabled={busy} onClick={onCancel}>cancel</button>
    </div>
    {error && <p role="alert">{error}</p>}
  </form>;
}
