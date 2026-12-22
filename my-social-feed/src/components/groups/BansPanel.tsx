"use client";
import api from "@/lib/api";
import { useList } from "@/hooks/useList";
import { when } from "@/lib/dates";
import { isAdmin, type Chat, type ChatBan } from "@/types/group";
import { plainList, quiet, row } from "./styles";

export default function BansPanel({ chat, onVote }: Readonly<{ chat: Chat; onVote: () => void }>) {
  const base = `/groups/${chat.id}`;
  const { items, error, run } = useList<ChatBan>(`${base}/bans`, "bans");
  const vote = async (username: string) => {
    if (await run(() => api.post(`${base}/votes`, { kind: "overturn_ban", username }))) onVote();
  };
  return (
    <>
      <p style={quiet}>
        Bans end by themselves. A permanent one needs two admins.
        {chat.votes_open_to_members ? " Any member can start a vote to lift one." : " In chats of more than 20 people, members can vote to lift one."}
      </p>
      {error && <p role="alert">{error}</p>}
      {items?.length === 0 && <p>Nobody is banned.</p>}
      <ul style={plainList}>
        {items?.map((ban) => (
          <li key={ban.id} style={{ padding: "6px 0", borderBottom: "1px solid #eee" }}>
            <strong className="keep-case">{ban.username}</strong> · {ban.expires_at === null ? "permanent" : `until ${when(ban.expires_at)}`}
            <div style={quiet}>{ban.rule}{ban.awaiting_second_admin && " · a second admin is needed to make it permanent"}</div>
            <div style={row}>
              {isAdmin(chat.my_role) && <button type="button" onClick={() => void run(() => api.delete(`${base}/bans/${ban.id}`))}>Lift</button>}
              {isAdmin(chat.my_role) && ban.awaiting_second_admin && (
                <button type="button" onClick={() => void run(() => api.post(`${base}/bans/${ban.id}/confirm`))}>Agree to permanent</button>
              )}
              {chat.votes_open_to_members && <button type="button" onClick={() => void vote(ban.username)}>Start a vote to lift it</button>}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
