"use client";

import { useRef, useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import { isAdmin, type Chat, type ChatTools as Tools } from "@/types/group";
import s from "@/components/learning/groupLearning.module.css";
import { quiet } from "./styles";
import ArchivedWidgets from "./widgets/ArchivedWidgets";
import layout from "./chatLayout.module.css";

const choices = [
  ["channels", "channels", "keep the old messages in main chat."],
  ["threads", "threads", "let a reply turn into its own conversation."],
  ["polls_events", "polls and events", "ask the chat or make plans together."],
  ["pins", "pinned messages", "admins can put useful messages up top."],
  ["widgets", "widgets", "keep a list, a tally or a note together."],
  ["games", "games", "start a turn-based game from a message."],
] as const;

type Props = {
  chat: Chat;
  tools: Tools;
  onChanged: () => void;
};

export default function ChatTools({ chat, tools, onChanged }: Readonly<Props>) {
  const [draft, setDraft] = useState<Partial<Tools>>({});
  const [name, setName] = useState("");
  const [pendingChannel, setPendingChannel] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const announce = chat.kind === "announce";
  const values = { ...tools, ...draft, ...(announce && { channels: false }) };
  const creating = values.channels && (!tools.channels || pendingChannel);
  const clean = name.trim().replace(/^#/, "").trim().toLowerCase();

  if (!isAdmin(chat.my_role)) return tools.widgets && tools.widgets_open
    ? <ArchivedWidgets chatId={chat.id} />
    : null;

  function reset() {
    setDraft({});
    setName("");
    setPendingChannel(false);
    setError("");
    setNotice("");
    heading.current?.focus();
  }

  async function save() {
    if (busy || (creating && !clean)) return;
    setBusy(true);
    setError("");
    setNotice("");
    const base = `/groups/${chat.id}`;
    let updated = false;
    try {
      await api.put(`${base}/tools`, values);
      updated = true;
      if (creating) {
        setPendingChannel(true);
        await api.post(`${base}/channels`, { name: clean });
      }
      reset();
      setNotice("saved.");
    } catch (e) {
      setError((updated ? "tools saved. " : "") + errorDetail(e, "couldn’t save.").toLowerCase());
    } finally {
      if (updated) onChanged();
      setBusy(false);
    }
  }

  return (
    <>
    <form className={`surface ${s.form} ${s.tile}`} data-role="panel"
      aria-label="chat tools" onSubmit={(e) => { e.preventDefault(); void save(); }}
      onKeyDown={(e) => { if (e.key === "Escape" && !busy) reset(); }}>
      <small>owner and admins</small>
      <h3 ref={heading} tabIndex={-1}>chat tools</h3>
      <p style={quiet}>pick what you actually need.</p>
      {choices.filter(([key]) => !announce || key !== "channels")
        .map(([key, label, hint]) => (
        <label key={key} className={`surface ${s.choice}`} data-role="button">
          <input type="checkbox" checked={Boolean(values[key])} aria-label={label}
            disabled={busy}
            onChange={(e) => setDraft({ ...draft, [key]: e.target.checked })} />
          <span>{label}<br /><small>{announce && key === "threads"
            ? "posters can open one thread on a post." : hint}</small></span>
        </label>
      ))}
      {values.widgets && <fieldset className={layout.fields} disabled={busy}>
        <legend>who can add and remove widgets?</legend>
        {[false, true].map((open) => (
          <label key={String(open)} className={`surface ${s.choice}`} data-role="button">
            <input type="radio" name="widgets-open"
              checked={Boolean(values.widgets_open) === open}
              onChange={() => setDraft({ ...draft, widgets_open: open })} />
            {open ? "everyone here" : "owners and admins"}
          </label>
        ))}
        <small>everyone who can post can edit what’s inside.</small>
      </fieldset>}
      {creating && <label>first new channel
        <input required maxLength={40} disabled={busy} value={name}
          onChange={(e) => setName(e.target.value)} />
        <small>everyone here can see every channel.</small>
      </label>}
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
      <div className={s.row}>
        <button className={s.primary} disabled={busy || (creating && !clean)}>save changes</button>
        <button type="button" disabled={busy} onClick={reset}>cancel</button>
      </div>
    </form>
    {tools.widgets && <ArchivedWidgets chatId={chat.id} />}
    </>
  );
}
