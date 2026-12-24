"use client";

import { useId, useRef, useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import { isAdmin, type Chat, type ChatChannel } from "@/types/group";
import s from "@/components/learning/groupLearning.module.css";
import layout from "./chatLayout.module.css";

type Props = {
  chat: Chat;
  current: ChatChannel;
  channels: ChatChannel[];
  onSelect: (id: number) => void;
  onChanged: () => void;
};

export default function ChannelPicker({
  chat, current, channels, onSelect, onChanged,
}: Readonly<Props>) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<"new" | number | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const picker = useRef<HTMLButtonElement>(null);
  const origin = useRef<HTMLButtonElement | null>(null);
  const listId = useId();
  const admin = isAdmin(chat.my_role);
  const base = `/groups/${chat.id}/channels`;
  const archived = channels.filter((c) => c.archived);
  const clean = name.trim().replace(/^#/, "").trim().toLowerCase();

  function close() {
    setOpen(false);
    picker.current?.focus();
  }

  function cancel() {
    setEditing(null);
    setError("");
    origin.current?.focus();
  }

  async function change(call: () => Promise<unknown>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await call();
      cancel();
      onChanged();
    } catch (e) {
      setError(errorDetail(e, "couldn’t change that channel.").toLowerCase());
    } finally {
      setBusy(false);
    }
  }

  function channel(c: ChatChannel) {
    const selected = c.id === current.id;
    return (
      <div key={c.id} className={layout.channel}>
        <button type="button" className="surface" data-role="button"
          aria-current={selected ? "true" : undefined}
          aria-pressed={selected} onClick={(e) => {
            onSelect(c.id);
            if (open) close();
            else e.currentTarget.focus();
          }}>
          {c.name}{selected && <span aria-hidden="true"> ✓</span>}
        </button>
        {admin && c.id !== 0 && (
          <details onKeyDown={(e) => {
            if (e.key !== "Escape") return;
            e.stopPropagation();
            e.currentTarget.open = false;
            e.currentTarget.querySelector("summary")?.focus();
          }}>
            <summary aria-label={`manage ${c.name}`}>•••</summary>
            <div className={`surface ${s.item}`} data-role="panel">
              {!c.archived && <button type="button" onClick={(e) => {
                origin.current = e.currentTarget;
                setName(c.name);
                setEditing(c.id);
              }}>rename</button>}
              <button type="button" disabled={busy} onClick={(e) => {
                origin.current = e.currentTarget;
                void change(() => api.put(`${base}/${c.id}/archive`, { archived: !c.archived }));
              }}>{c.archived ? "restore" : "archive"}</button>
            </div>
          </details>
        )}
      </div>
    );
  }

  return (
    <nav aria-label="channels" className={layout.picker} onKeyDown={(e) => {
      if (e.key !== "Escape") return;
      if (editing !== null) cancel();
      else if (open) close();
    }}>
      <button ref={picker} type="button" className={`surface ${layout.phone}`}
        data-role="button"
        aria-expanded={open} aria-controls={listId} onClick={() => setOpen(!open)}>
        {current.name} · channels ▾
      </button>
      <div id={listId} className={`surface ${s.tile} ${layout.channelList}`}
        data-role="panel" data-open={open}>
        <h3>channels</h3>
        {channels.filter((c) => !c.archived).map(channel)}
        {archived.length > 0 && <details open={current.archived || undefined}>
          <summary>archived</summary>{archived.map(channel)}
        </details>}
        {admin && <button type="button" onClick={(e) => {
          origin.current = e.currentTarget;
          setName("");
          setEditing("new");
        }}>＋ add a channel</button>}
        {editing !== null && <form className={s.form} onSubmit={(e) => {
          e.preventDefault();
          if (clean) void change(() => editing === "new"
            ? api.post(base, { name: clean }) : api.put(`${base}/${editing}`, { name: clean }));
        }}>
          <label>channel name<input autoFocus required maxLength={40} value={name}
            onChange={(e) => setName(e.target.value)} /></label>
          <button disabled={busy || !clean}>save</button>
          <button type="button" onClick={cancel}>cancel</button>
        </form>}
        {error && <p role="alert">{error}</p>}
      </div>
    </nav>
  );
}
