"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import FloatingButtons from "@/components/FloatingButtons";
import EndedChats from "@/components/groups/EndedChats";
import InvitationCard from "@/components/groups/InvitationCard";
import NewChatForm from "@/components/groups/NewChatForm";
import { plainList, quiet } from "@/components/groups/styles";
import { useLiveEvents } from "@/hooks/useLiveEvents";
import type { ChatSummary, Invitation } from "@/types/group";

/** Your chats and invitations. With ?share=<post id>, choosing a chat sends the post there. */
export default function GroupsApp() {
  const router = useRouter();
  const share = Number(useSearchParams().get("share")) || null;
  const [chats, setChats] = useState<ChatSummary[] | null>(null);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await api.get("/groups");
      setChats(res.data.chats);
      setInvitations(res.data.invitations);
    } catch (e) {
      setError(errorDetail(e, "Couldn't load your chats"));
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  useLiveEvents(["group", "group_read", "notification"], () => void load());

  const open = async (chatId: number) => {
    if (share !== null) {
      const form = new FormData();
      form.append("post_id", String(share));
      try {
        await api.post(`/groups/${chatId}/messages`, form);
      } catch (e) {
        setError(errorDetail(e, "Couldn't send the post there"));
        return;
      }
    }
    router.push(`/groups/${chatId}`);
  };

  return (
    <main style={{ padding: 20, maxWidth: 720, margin: "auto" }}>
      <FloatingButtons />
      <h1>Group chats</h1>
      {share !== null && <p role="status">Choose a chat to send the post to. <Link href="/groups">Cancel</Link></p>}
      {error && <p role="alert">{error}</p>}
      {invitations.map((inv) => (
        <InvitationCard key={inv.id} invitation={inv} onJoined={(id) => router.push(`/groups/${id}`)} onChanged={() => void load()} />
      ))}
      <button type="button" aria-expanded={starting} onClick={() => setStarting((on) => !on)}>{starting ? "Never mind" : "New chat"}</button>
      {starting && <NewChatForm onStarted={(id) => void open(id)} />}
      {chats === null && !error && <p>Loading…</p>}
      {chats?.length === 0 && <p>No chats yet. Start one, or ask a friend for an invite link.</p>}
      <ul style={plainList}>
        {chats?.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              onClick={() => void open(c.id)}
              style={{ width: "100%", textAlign: "left", padding: 10, border: "none", borderBottom: "1px solid #eee", background: "none", color: "inherit", cursor: "pointer" }}
            >
              <span className="keep-case" style={{ fontWeight: c.unread ? 700 : 500 }}>{c.name}</span>
              <span style={quiet}> · {c.member_count}</span>
              {c.unread > 0 && <span style={{ color: "#b03020" }}> · {c.unread} new</span>}
              {c.last_message && <span style={{ ...quiet, display: "block" }}>{c.last_message}</span>}
            </button>
          </li>
        ))}
      </ul>
      <EndedChats onRevived={(id) => router.push(`/groups/${id}`)} />
    </main>
  );
}
