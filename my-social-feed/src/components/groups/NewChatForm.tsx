"use client";
import { useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import { card, quiet } from "./styles";

export const splitNames = (text: string): string[] =>
  [...new Set(text.split(/[\s,]+/).map((name) => name.replace(/^@/, "")).filter(Boolean))];
export const splitLines = (text: string): string[] => text.split("\n").map((line) => line.trim()).filter(Boolean);

const field = { display: "block", width: "100%", padding: 6, marginBottom: 10 } as const;

export default function NewChatForm({ onStarted }: Readonly<{ onStarted: (chatId: number) => void }>) {
  const [name, setName] = useState("");
  const [people, setPeople] = useState("");
  const [rules, setRules] = useState("");
  const [error, setError] = useState("");

  const start = async () => {
    try {
      const body = { name: name.trim(), usernames: splitNames(people), rules: splitLines(rules) };
      const res = await api.post("/groups", body);
      onStarted(res.data.id);
    } catch (e) {
      setError(errorDetail(e, "Couldn't start the chat"));
    }
  };

  return (
    <form style={card} aria-label="New chat" onSubmit={(e) => { e.preventDefault(); void start(); }}>
      <label>Name<input style={field} value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></label>
      <label>Who to invite (usernames)<input style={field} value={people} placeholder="ann, ben" onChange={(e) => setPeople(e.target.value)} /></label>
      <label>Rules of your own, one per line (optional)<textarea style={field} rows={3} value={rules} onChange={(e) => setRules(e.target.value)} /></label>
      <p style={quiet}>
        People you invite choose whether to join. Group chats aren&apos;t end-to-end encrypted; moderators see messages only when someone
        reports them.
      </p>
      <button type="submit" disabled={!name.trim()}>Start chat</button>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}
