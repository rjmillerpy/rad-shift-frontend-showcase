"use client";
import api from "@/lib/api";
import { useList } from "@/hooks/useList";
import { when } from "@/lib/dates";
import type { EndedChat } from "@/types/group";
import { plainList, quiet } from "./styles";

/** Chats that ended in the last 30 days and can be brought back. */
export default function EndedChats({ onRevived }: Readonly<{ onRevived: (chatId: number) => void }>) {
  const { items, error, run } = useList<EndedChat>("/groups/ended", "chats");
  const revive = async (chat: EndedChat) => {
    if (await run(() => api.post(`/groups/${chat.id}/revive`))) onRevived(chat.id);
  };
  if (!items?.length && !error) return null;
  return (
    <details style={{ marginTop: 24 }}>
      <summary>Ended chats</summary>
      <p style={quiet}>Reviving one invites everyone who was in it. Only those who accept come back, and old messages show again only if all of them agree.</p>
      <ul style={plainList}>
        {items?.map((chat) => (
          <li key={chat.id} style={{ padding: "6px 0" }}>
            <span className="keep-case">{chat.name}</span> <button type="button" onClick={() => void revive(chat)}>Revive</button>
            <div style={quiet}>Deleted for good {when(chat.gone_at)}</div>
          </li>
        ))}
      </ul>
      {error && <p role="alert">{error}</p>}
    </details>
  );
}
