"use client";
import api from "@/lib/api";
import { useList } from "@/hooks/useList";
import { box, btn, faint } from "./styles";

type Proposal = { id: number; username: string; rule: string | null; reason: string; proposed_by: string; mine: boolean; created_at: number };

/** Permanent bans one moderator asked for, waiting for another to agree. */
export default function BanProposals() {
  const { items, error, run } = useList<Proposal>("/admin/ban-proposals", "proposals");
  const decide = (p: Proposal, how: "confirm" | "reject") => void run(() => api.post(`/admin/ban-proposals/${p.id}/${how}`));
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {items?.length === 0 && <p>No permanent bans are waiting.</p>}
      {items?.map((p) => (
        <div key={p.id} style={box}>
          <strong className="keep-case">{p.username}</strong>
          <div style={faint}><span className="keep-case">{p.proposed_by}</span> asked to ban them. Rule: {p.rule}. <span className="keep-case">{p.reason}</span></div>
          {p.mine ? <p>A different moderator has to agree.</p> : <button type="button" style={btn("#b03020")} onClick={() => decide(p, "confirm")}>Agree to the ban</button>}
          <button type="button" style={btn("#555")} onClick={() => decide(p, "reject")}>{p.mine ? "Withdraw" : "Don't ban"}</button>
        </div>
      ))}
    </>
  );
}
