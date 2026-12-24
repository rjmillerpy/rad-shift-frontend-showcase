"use client";
import { useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import { quiet } from "./styles";
import s from "@/components/learning/groupLearning.module.css";
import layout from "./chatLayout.module.css";

export const splitNames = (text: string): string[] =>
  [...new Set(text.split(/[\s,]+/).map((name) => name.replace(/^@/, "")).filter(Boolean))];
export const splitLines = (text: string): string[] => text.split("\n").map((line) => line.trim()).filter(Boolean);

const field = { display: "block", width: "100%", padding: 6, marginBottom: 10 } as const;

export default function NewChatForm({ onStarted }: Readonly<{ onStarted: (chatId: number) => void }>) {
  const [name, setName] = useState("");
  const [people, setPeople] = useState("");
  const [rules, setRules] = useState("");
  const [announce, setAnnounce] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const start = async () => {
    if (busy || !name.trim()) return;
    setBusy(true);
    setError("");
    try {
      const body = {
        name: name.trim(), usernames: splitNames(people),
        rules: splitLines(rules), ...(announce && { announce: true }),
      };
      const res = await api.post("/groups", body);
      onStarted(res.data.id);
    } catch (e) {
      setError(errorDetail(e, "Couldn't start the chat"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className={`surface ${s.tile} ${s.form} ${layout.room}`}
      data-role="panel" aria-label="New chat"
      onSubmit={(e) => { e.preventDefault(); void start(); }}>
      <fieldset className={layout.fields} disabled={busy}>
        <legend>what kind of chat?</legend>
        <label className={`surface ${s.choice}`} data-role="button">
          <input type="radio" name="chat-kind" checked={!announce}
            onChange={() => setAnnounce(false)} />
          <span>ordinary group<br /><small>everyone can post and reply.</small></span>
        </label>
        <label className={`surface ${s.choice}`} data-role="button">
          <input type="radio" name="chat-kind" checked={announce}
            onChange={() => setAnnounce(true)} />
          <span>announcement chat<br />
            <small>named posters post. everyone can react and use open threads.</small>
          </span>
        </label>
      </fieldset>
      {announce && <p className={layout.note}>notifications start off. you can name posters in people.</p>}
      <label>Name<input required style={field} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></label>
      <label>Who to invite (usernames)<input style={field} value={people} placeholder="ann, ben" onChange={(e) => setPeople(e.target.value)} /></label>
      <label>Rules of your own, one per line (optional)<textarea style={field} rows={3} value={rules} onChange={(e) => setRules(e.target.value)} /></label>
      <p style={quiet}>
        People you invite choose whether to join. Group chats aren&apos;t end-to-end encrypted; moderators see messages only when someone
        reports them.
      </p>
      <button type="submit" className={s.primary} disabled={busy || !name.trim()}>Start chat</button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
