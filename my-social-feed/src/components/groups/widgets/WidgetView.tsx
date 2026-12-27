"use client";

import { useEffect, useRef, useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import { when } from "@/lib/dates";
import type { Widget, WidgetEdit } from "@/types/group";
import s from "@/components/learning/groupLearning.module.css";
import layout from "../chatLayout.module.css";

type Props = {
  chatId: number;
  widget: Widget;
  canManage: boolean;
  canEdit: boolean;
  onUpdate: (widget: Widget) => void;
  onRemove: () => void;
};

type ItemDraft = { id: string; text: string; rev: number };
type NoteDraft = { text: string; version: number };

const titles = { list: "shared list", tally: "tally", note: "shared note" };

export default function WidgetView({
  chatId, widget: w, canManage, canEdit, onUpdate, onRemove,
}: Readonly<Props>) {
  const [adding, setAdding] = useState("");
  const [editing, setEditing] = useState<ItemDraft | null>(null);
  const [note, setNote] = useState<NoteDraft | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [reapply, setReapply] = useState<WidgetEdit | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const editBox = useRef<HTMLInputElement>(null);
  const removeButton = useRef<HTMLButtonElement>(null);
  const base = `/groups/${chatId}/widgets/${w.id}`;
  const items = w.list?.items ?? [];
  const counters = w.tally?.counters ?? [];
  const list = w.kind === "list";
  const full = list ? items.length >= 100 : counters.length >= 12;
  const editId = editing?.id;

  useEffect(() => { heading.current?.focus(); }, []);
  useEffect(() => { if (editId) editBox.current?.focus(); }, [editId]);

  async function run(call: () => Promise<void>, operation?: WidgetEdit) {
    if (busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    setReapply(null);
    try {
      await call();
    } catch (e) {
      const response = (e as {
        response?: { status: number; data?: { detail?: { widget?: Widget } } };
      }).response;
      const newer = response?.data?.detail?.widget;
      if (response?.status === 409 && newer?.id === w.id) {
        onUpdate(newer);
        setNotice("someone changed this first. the newer value is shown.");
        if (operation?.op === "set_text") {
          setNote(null);
          setReapply({ ...operation, version: newer.version });
        } else if (operation?.op === "set_item") {
          setEditing(null);
          const item = newer.list?.items.find((i) => i.id === operation.item_id);
          if (item) setReapply({ ...operation, rev: item.rev });
        }
      } else {
        setError(errorDetail(e, "couldn’t save this change.").toLowerCase());
      }
    } finally {
      setBusy(false);
    }
  }

  function edit(operation: WidgetEdit) {
    if (!canEdit) return;
    void run(async () => {
      const { data } = await api.post<Widget>(`${base}/edit`, operation);
      onUpdate(data);
      if (operation.op === "add_item" || operation.op === "add_counter") setAdding("");
      if (operation.op === "set_item" && operation.text !== undefined) setEditing(null);
      if (operation.op === "set_text") setNote(null);
      setNotice("saved.");
    }, operation);
  }

  function rename() {
    if (!name?.trim() || !canManage) return;
    void run(async () => {
      const { data } = await api.patch<Widget>(base, { name: name.trim() });
      onUpdate(data);
      setName(null);
      setNotice("renamed.");
      heading.current?.focus();
    });
  }

  return <article className={`${s.form} ${layout.widget}`} aria-label={w.name}>
    <small>{titles[w.kind]}</small>
    <h3 tabIndex={-1} ref={heading} className="keep-case">{w.name}</h3>
    <div aria-live="polite" aria-atomic="true">{notice}</div>
    {error && <p role="alert">{error}</p>}
    {reapply && canEdit && <div className={s.row}>
      <button type="button" disabled={busy} onClick={() => edit(reapply)}>reapply my change</button>
      <button type="button" onClick={() => {
        setReapply(null);
        setNotice("");
      }}>keep newer value</button>
    </div>}
    {list && items.map((item) => <div key={item.id} className={layout.widgetRow}>
      <label className={`surface ${layout.widgetCheck}`} data-role="button">
        <input type="checkbox" aria-label={item.text}
          checked={item.done} disabled={busy || !canEdit}
          onChange={() => edit({
            op: "set_item", item_id: item.id, rev: item.rev, done: !item.done,
          })} />
      </label>
      <span className={`keep-case ${layout.widgetText}`}>
        {item.done ? <s>{item.text}</s> : item.text}
      </span>
      {canEdit && (editing?.id === item.id ? (
        <form className={`${s.form} ${layout.widgetEdit}`} onSubmit={(e) => {
          e.preventDefault();
          if (editing.text.trim()) edit({
            op: "set_item", item_id: item.id, rev: editing.rev, text: editing.text.trim(),
          });
        }}>
          <label>edit item<input ref={editBox} maxLength={200} required disabled={busy}
            value={editing.text} onChange={(e) => setEditing({ ...editing, text: e.target.value })} /></label>
          <div className={s.row}>
            <button disabled={busy || !editing.text.trim()}>save item</button>
            <button type="button" disabled={busy} onClick={() => setEditing(null)}>cancel</button>
          </div>
        </form>
      ) : <div className={layout.widgetActions}>
        <button type="button" aria-label={`edit ${item.text}`} disabled={busy}
          onClick={() => setEditing({ id: item.id, text: item.text, rev: item.rev })}>edit</button>
        <button type="button" aria-label={`remove ${item.text}`} disabled={busy}
          onClick={() => edit({ op: "remove_item", item_id: item.id })}>remove</button>
      </div>)}
    </div>)}
    {w.kind === "tally" && counters.map((counter) => <div key={counter.id}
      className={`surface ${layout.tallyRow}`} data-role="panel">
      <strong className={`keep-case ${layout.widgetText}`}>{counter.label}</strong>
      <div className={layout.widgetActions}>
        <div className={layout.tallyControls}>
          {canEdit && <button type="button" aria-label={`decrease ${counter.label}`}
            disabled={busy || counter.count <= 0}
            onClick={() => edit({ op: "bump", counter_id: counter.id, by: -1 })}>
            −
          </button>}
          <span aria-live="polite">{counter.count}</span>
          {canEdit && <button type="button" aria-label={`increase ${counter.label}`}
            disabled={busy || counter.count >= 9999}
            onClick={() => edit({ op: "bump", counter_id: counter.id, by: 1 })}>
            +
          </button>}
        </div>
        {canEdit && <button type="button" disabled={busy} aria-label={`remove ${counter.label}`}
          onClick={() => edit({ op: "remove_counter", counter_id: counter.id })}>remove</button>}
      </div>
    </div>)}
    {canEdit && w.kind !== "note" && (full ? <p>{list ? "100 items" : "12 counters"} · full</p> :
      <form className={s.form} onSubmit={(e) => {
        e.preventDefault();
        if (adding.trim()) edit(list ? { op: "add_item", text: adding.trim() }
          : { op: "add_counter", label: adding.trim() });
      }}>
        <label>{list ? "add something" : "counter name"}
          <input required maxLength={list ? 200 : 40} value={adding} disabled={busy}
            onChange={(e) => setAdding(e.target.value)} />
        </label>
        <button className={s.primary} disabled={busy || !adding.trim()}>
          {list ? "add item" : "add counter"}
        </button>
      </form>)}
    {w.kind === "note" && <form className={s.form} onSubmit={(e) => {
      e.preventDefault();
      if (note) edit({ op: "set_text", ...note });
    }}>
      <label>note<textarea className="surface keep-case" data-role="input" rows={6}
        maxLength={2000} readOnly={!canEdit} disabled={busy} value={note?.text ?? w.note?.text ?? ""}
        onChange={(e) => {
          setReapply(null);
          setNote({ text: e.target.value, version: note?.version ?? w.version });
        }} /></label>
      {canEdit && <button className={s.primary} disabled={!note || busy}>save note</button>}
    </form>}
    <small>last changed by {w.updated_by ?? "someone"} · {when(w.updated_at)}</small>
    {canManage && <details>
      <summary>manage widget</summary>
      <form className={s.form} onSubmit={(e) => { e.preventDefault(); rename(); }}>
        <label>widget name<input required maxLength={40} disabled={busy} value={name ?? w.name}
          onChange={(e) => setName(e.target.value)} /></label>
        <button disabled={busy || !name?.trim() || name.trim() === w.name}>rename</button>
      </form>
      <button ref={removeButton} type="button" aria-expanded={removing} disabled={busy}
        onClick={() => setRemoving(!removing)}>remove widget</button>
      {removing && <div role="group" aria-label="confirm removal">
        <p>remove this widget? it will be archived. an admin can restore it from chat tools.</p>
        <div className={s.row}>
          <button type="button" disabled={busy} onClick={() => void run(async () => {
            await api.delete(base);
            onRemove();
          })}>confirm removal</button>
          <button type="button" disabled={busy} onClick={() => {
            setRemoving(false);
            removeButton.current?.focus();
          }}>cancel</button>
        </div>
      </div>}
    </details>}
  </article>;
}
