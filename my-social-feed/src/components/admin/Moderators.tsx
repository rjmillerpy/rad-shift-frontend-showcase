"use client";
import { useList } from "@/hooks/useList";
import { box, faint } from "./styles";

type Moderator = { username: string; actions: number; appeals_decided: number; overturned: number; overturned_share: number | null; needs_review: boolean };

/** How often each moderator's decisions are overturned. A high share means they get reviewed. */
export default function Moderators() {
  const { items, error } = useList<Moderator>("/admin/moderators", "moderators");
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {items?.length === 0 && <p>No decisions yet.</p>}
      {items?.map((m) => (
        <div key={m.username} style={box}>
          <strong className="keep-case">{m.username}</strong>{m.needs_review && <strong style={{ color: "#ff9c8f" }}> · needs a review</strong>}
          <div style={faint}>
            {m.actions} decisions · {m.overturned} of {m.appeals_decided} appeals overturned
            {m.overturned_share !== null && ` (${Math.round(m.overturned_share * 100)}%)`}
          </div>
        </div>
      ))}
    </>
  );
}
