"use client";
import { useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import { when } from "@/lib/dates";

export type Decision = {
  id: number;
  what: string;
  about: string | null;
  until: number | null;
  rule: string | null;
  reason: string | null;
  decided_at: number;
  can_appeal: boolean;
  appeal: { status: "pending" | "upheld" | "overturned"; text: string; note: string | null } | null;
};

const OUTCOME = {
  pending: "Your appeal is waiting for a moderator.",
  upheld: "Your appeal was turned down.",
  overturned: "Your appeal succeeded, and this was undone.",
} as const;

/** One thing a moderator decided about you, and your one appeal of it. */
export default function DecisionCard({ decision: d, onAppealed }: Readonly<{ decision: Decision; onAppealed: () => void }>) {
  const [writing, setWriting] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const send = async () => {
    try {
      await api.post(`/moderation/decisions/${d.id}/appeal`, { text: text.trim() });
      setWriting(false);
      onAppealed();
    } catch (e) {
      setError(errorDetail(e, "Couldn't send your appeal"));
    }
  };
  return (
    <li style={{ border: "1px solid #ddd", borderRadius: 10, padding: 12, marginBottom: 12 }}>
      <strong>{d.what}</strong> <span style={{ color: "#555" }}>· {when(d.decided_at)}</span>
      {d.about && <blockquote style={{ margin: "6px 0", paddingLeft: 10, borderLeft: "3px solid #ddd" }}>{d.about}</blockquote>}
      {d.until !== null && <p>Until {when(d.until)}</p>}
      <p>
        {d.rule && <>Rule: <strong>{d.rule}</strong>. </>}
        {d.reason && <>The moderator wrote: <span className="keep-case">{d.reason}</span></>}
      </p>
      {d.appeal && (
        <p>
          {OUTCOME[d.appeal.status]}
          {d.appeal.note && <> They wrote: <span className="keep-case">{d.appeal.note}</span></>}
        </p>
      )}
      {d.can_appeal && !writing && <button type="button" onClick={() => setWriting(true)}>Appeal</button>}
      {writing && (
        <form onSubmit={(e) => { e.preventDefault(); void send(); }}>
          <label>
            Why is this wrong? You can appeal each decision once.
            <textarea rows={4} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} style={{ width: "100%" }} />
          </label>
          <button type="submit" disabled={!text.trim()}>Send appeal</button>
        </form>
      )}
      {error && <p role="alert">{error}</p>}
    </li>
  );
}
