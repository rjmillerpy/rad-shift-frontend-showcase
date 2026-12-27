"use client";

import { useEffect, useRef, useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import type { Chat, Widget, WidgetPage } from "@/types/group";
import s from "@/components/learning/groupLearning.module.css";
import layout from "../chatLayout.module.css";
import WidgetCatalog from "./WidgetCatalog";
import WidgetView from "./WidgetView";

type Props = {
  chat: Chat;
  revision: number;
  onBack: () => void;
};

export default function WidgetsPanel({ chat, revision, onBack }: Readonly<Props>) {
  const [page, setPage] = useState<WidgetPage | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [catalog, setCatalog] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [attempt, setAttempt] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const generation = useRef(0);
  const current = page?.widgets.find((w) => w.id === selected) ?? page?.widgets[0];
  const canEdit = (!chat.muted_until || chat.muted_until * 1000 <= Date.now()) &&
    (chat.kind !== "announce" || Boolean(chat.i_post));

  useEffect(() => { heading.current?.focus(); }, []);
  useEffect(() => {
    const request = ++generation.current;
    async function load() {
      try {
        const { data } = await api.get<WidgetPage>(`/groups/${chat.id}/widgets?archived=false`);
        if (request !== generation.current) return;
        setPage(data);
        setError("");
        if (!data.can_manage) setCatalog(false);
      } catch (e) {
        if (request === generation.current) {
          setError(errorDetail(e, "couldn’t load widgets.").toLowerCase());
        }
      }
    }
    void load();
    return () => { generation.current++; };
  }, [chat.id, revision, attempt]);

  function update(widget: Widget) {
    generation.current++;
    setPage((old) => old && ({
      ...old,
      widgets: old.widgets.some((w) => w.id === widget.id)
        ? old.widgets.map((w) => w.id === widget.id ? widget : w)
        : [...old.widgets, widget],
    }));
  }

  function cancel() {
    setCatalog(false);
    requestAnimationFrame(() => addButton.current?.focus());
  }

  return <section aria-label="widgets" data-role="panel"
    className={`surface ${s.tile} ${s.form} ${layout.thread} ${layout.sharedPanel}`}
    onKeyDown={(e) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      e.preventDefault();
      if (catalog) cancel();
      else onBack();
    }}>
    <div className={s.spread}>
      <h2 tabIndex={-1} ref={heading}>widgets</h2>
      <button type="button" className={s.back} onClick={onBack}>← back to {chat.name}</button>
    </div>
    {notice && <p role="status">{notice}</p>}
    {error && <p role="alert">{error} <button type="button"
      onClick={() => setAttempt((n) => n + 1)}>try again</button></p>}
    {!page && !error && <p role="status">loading…</p>}
    {page && (catalog && page.can_manage ? (
      <WidgetCatalog chatId={chat.id} onCancel={cancel} onAdded={(widget) => {
        update(widget);
        setSelected(widget.id);
        setCatalog(false);
        setNotice("");
      }} />
    ) : <>
      {page.widgets.length > 1 && <label>choose a widget
        <select value={current?.id} onChange={(e) => setSelected(Number(e.target.value))}>
          {page.widgets.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
        </select>
      </label>}
      {!current && <p>no widgets here yet.</p>}
      {current && <WidgetView key={current.id} chatId={chat.id} widget={current}
        canManage={page.can_manage} canEdit={canEdit} onUpdate={update} onRemove={() => {
          generation.current++;
          setPage((old) => old && ({ ...old, widgets: old.widgets.filter((w) => w.id !== current.id) }));
          setSelected(null);
          setNotice("archived. an admin can restore it from chat tools.");
          heading.current?.focus();
        }} />}
      {page.can_manage && <button type="button" ref={addButton} disabled={page.widgets.length >= 20}
        onClick={() => { setCatalog(true); setNotice(""); }}>add a widget</button>}
    </>)}
  </section>;
}
