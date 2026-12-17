"use client";
import api from "@/lib/api";
import { useList } from "@/hooks/useList";
import { when } from "@/lib/dates";
import type { Chat, ChatVote } from "@/types/group";
import { plainList, quiet, row } from "./styles";

const QUESTION = { overturn_ban: "Lift the ban on", remove_admin: "Remove as admin:" } as const;

export default function VotesPanel({ chat }: Readonly<{ chat: Chat }>) {
  const base = `/groups/${chat.id}/votes`;
  const { items, error, run } = useList<ChatVote>(base, "votes");
  const choice = (vote: ChatVote, yes: boolean) => (
    <button type="button" aria-pressed={vote.my_vote === yes} onClick={() => void run(() => api.post(`${base}/${vote.id}`, { yes }))}>
      {yes ? "Yes" : "No"}{vote.my_vote === yes && " ✓"}
    </button>
  );
  return (
    <>
      <p style={quiet}>Votes are secret, and the count shows when they end.</p>
      {error && <p role="alert">{error}</p>}
      {items?.length === 0 && <p>No votes yet.</p>}
      <ul style={plainList}>
        {items?.map((vote) => (
          <li key={vote.id} style={{ padding: "6px 0", borderBottom: "1px solid #eee" }}>
            {QUESTION[vote.kind]} <strong>{vote.target}</strong>
            {vote.status === "open" ? (
              <>
                <div style={quiet}>Open until {when(vote.closes_at)}</div>
                {vote.can_vote ? <div style={row}>{choice(vote, true)}{choice(vote, false)}</div> : <div style={quiet}>You joined after it opened, so you can&apos;t vote.</div>}
              </>
            ) : (
              <div style={quiet}>{vote.status === "passed" ? "Passed" : "Didn't pass"}: {vote.yes ?? 0} yes, {vote.no ?? 0} no</div>
            )}
          </li>
        ))}
      </ul>
    </>
  );
}
