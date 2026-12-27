"use client";

import { useEffect, useRef, useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import type { Widget, WidgetPage } from "@/types/group";
import s from "@/components/learning/groupLearning.module.css";
import layout from "../chatLayout.module.css";

export default function ArchivedWidgets({ chatId }: Readonly<{ chatId: number }>) {
  const [widgets, setWidgets] = useState<Widget[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [attempt, setAttempt] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const base = `/groups/${chatId}/widgets`;

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const { data } = await api.get<WidgetPage>(`${base}?archived=true`);
        if (active) setWidgets(data.widgets);
      } catch (e) {
        if (active) setError(errorDetail(e, "couldn’t load archived widgets.").toLowerCase());
      }
    }
    void load();
    return () => { active = false; };
  }, [base, attempt]);

  async function restore(widget: Widget) {
    if (busy) return;
    setBusy(true);
    setNotice("");
    setError("");
    try {
      await api.post<Widget>(`${base}/${widget.id}/restore`);
      setWidgets((items) => items?.filter((w) => w.id !== widget.id) ?? []);
      setNotice(`${widget.name} restored.`);
      heading.current?.focus();
    } catch (e) {
      setError(errorDetail(e, "couldn’t restore this widget.").toLowerCase());
    } finally {
      setBusy(false);
    }
  }

  return <section aria-label="archived widgets"
    className={`surface ${s.tile} ${s.form} ${layout.room}`} data-role="panel">
    <h3 ref={heading} tabIndex={-1}>archived widgets</h3>
    {!widgets && !error && <p role="status">loading…</p>}
    {widgets?.length === 0 && <p>nothing archived.</p>}
    {widgets?.map((widget) => <div key={widget.id} className={s.spread}>
      <span className="keep-case">{widget.name}</span>
      <button type="button" disabled={busy} aria-label={`restore ${widget.name}`}
        onClick={() => void restore(widget)}>restore</button>
    </div>)}
    {notice && <p role="status">{notice}</p>}
    {error && <p role="alert">{error} {!widgets && <button type="button"
      onClick={() => { setError(""); setAttempt((n) => n + 1); }}>try again</button>}</p>}
  </section>;
}
