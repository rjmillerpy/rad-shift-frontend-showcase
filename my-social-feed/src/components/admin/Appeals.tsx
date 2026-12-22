"use client";
import { useState } from "react";
import api from "@/lib/api";
import { useList } from "@/hooks/useList";
import { box, btn, faint, input } from "./styles";

type Appeal = {
  id: number; username: string; what: string; about: string | null; rule: string | null;
  reason: string | null; text: string; created_at: number; can_decide: boolean;
};

function AppealCard({ appeal: a, onDecide }: Readonly<{ appeal: Appeal; onDecide: (overturn: boolean, note: string) => void }>) {
  const [note, setNote] = useState("");
  return (
    <div style={box}>
      <strong className="keep-case">{a.username}</strong>: {a.what}
      {a.about && <blockquote className="keep-case">{a.about}</blockquote>}
      <div style={faint}>{a.rule ? `Rule: ${a.rule}. ` : ""}{a.reason}</div>
      <p>They wrote: <span className="keep-case">{a.text}</span></p>
      {a.can_decide ? (
        <>
          <label>Your answer (they&apos;ll read this)<textarea style={input} rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></label>
          <button type="button" style={btn("#1e7e45")} disabled={!note.trim()} onClick={() => onDecide(true, note.trim())}>Overturn and undo it</button>
          <button type="button" style={btn("#555")} disabled={!note.trim()} onClick={() => onDecide(false, note.trim())}>Keep the decision</button>
        </>
      ) : <p>You had a part in this decision, so another moderator has to look.</p>}
    </div>
  );
}

export default function Appeals() {
  const { items, error, run } = useList<Appeal>("/admin/appeals", "appeals");
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {items?.length === 0 && <p>No appeals are waiting.</p>}
      {items?.map((a) => (
        <AppealCard key={a.id} appeal={a} onDecide={(overturn, note) => void run(() => api.post(`/admin/appeals/${a.id}`, { overturn, note }))} />
      ))}
    </>
  );
}
