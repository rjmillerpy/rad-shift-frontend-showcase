"use client";
import { useRef, useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import { when } from "@/lib/dates";
import type { Chat, ChatMessage } from "@/types/group";
import { linkButton, quiet, row } from "./styles";
import s from "@/components/learning/groupLearning.module.css";

export const MAX_CHAT_TEXT = 4000;
const MENTION = /(^|\s)@(\S*)$/;
const MAX_SUGGESTIONS = 5;

type Props = { chat: Chat; replyTo: ChatMessage | null; onClearReply: () => void; onSent: () => void };

/** Text, a picture, a reply and @mentions. */
export default function Composer({ chat, replyTo, onClearReply, onSent }: Readonly<Props>) {
  const [text, setText] = useState("");
  const [image, setImage] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  if (chat.muted_until && chat.muted_until * 1000 > Date.now()) {
    return <p role="status">You&apos;re muted here until {when(chat.muted_until)}. {chat.mute_rule}</p>;
  }

  const typed = MENTION.exec(text)?.[2]?.toLowerCase();
  const suggestions = typed === undefined ? [] : chat.members
    .map((m) => m.username)
    .filter((name) => name !== chat.my_username && name.toLowerCase().startsWith(typed))
    .slice(0, MAX_SUGGESTIONS);
  const ready = Boolean(text.trim() || image) && !sending;

  const send = async () => {
    if (!ready) return;
    setSending(true);
    setError("");
    const form = new FormData();
    if (text.trim()) form.append("text", text.trim());
    if (image) form.append("image", image);
    if (replyTo) form.append("reply_to", String(replyTo.id));
    try {
      await api.post(`/groups/${chat.id}/messages`, form);
      setText("");
      setImage(null);
      if (picker.current) picker.current.value = "";
      onClearReply();
      onSent();
    } catch (e) {
      setError(errorDetail(e, "Couldn't send"));
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={(e) => { e.preventDefault(); void send(); }} style={{ borderTop: "1px solid #ddd", paddingTop: 8 }}>
      {replyTo && (
        <div style={quiet}>
          Replying to <span className="keep-case">{replyTo.username}</span>: {replyTo.text ? <span className="keep-case">{replyTo.text.slice(0, 80)}</span> : "a picture or post"}{" "}
          <button type="button" style={linkButton} onClick={onClearReply}>Cancel reply</button>
        </div>
      )}
      {suggestions.length > 0 && (
        <div role="group" aria-label="People to mention" style={row}>
          {suggestions.map((name) => (
            <button key={name} type="button" onClick={() => { setText(text.replace(MENTION, `$1@${name} `)); box.current?.focus(); }} className="keep-case">@{name}</button>
          ))}
        </div>
      )}
      <div style={{ display: "flex", gap: 8 }}>
        <textarea
          ref={box}
          aria-label={`Message ${chat.name}`}
          value={text}
          maxLength={MAX_CHAT_TEXT}
          rows={2}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              void send();
            }
          }}
          style={{ flex: 1, minWidth: 0 }}
        />
        <button type="submit" disabled={!ready}>{sending ? "Sending…" : "Send"}</button>
      </div>
      <label className={s.picture}>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"
          fill="none" stroke="currentColor" strokeWidth="1.8"
          strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <circle cx="8" cy="9" r="1.5" />
          <path d="m3 17 5-5 4 4 4-5 5 6" />
        </svg>
        add a picture
        <input ref={picker} type="file" accept="image/*"
          onChange={(e) => setImage(e.target.files?.[0] ?? null)} />
      </label>
      {image && <span role="status" className={`${s.pictureName} keep-case`}>
        {image.name}
      </span>}
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
