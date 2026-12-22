"use client";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import { loadDevice } from "@/lib/dmKeys";
import type { MyDevice } from "@/lib/dmCrypto";
import FloatingButtons from "@/components/FloatingButtons";
import { useLiveEvents } from "@/hooks/useLiveEvents";
import type { Conversation } from "@/types/dm";
import ConversationView from "./ConversationView";
import DeviceSetup from "./DeviceSetup";
import RecoveryBackup from "./RecoveryBackup";

type Tab = "chats" | "requests";

export function isIncomingRequest(c: Conversation): boolean {
  return c.status === "request" && !c.requested_by_me;
}

export default function MessagesApp() {
  const params = useSearchParams();
  const [username, setUsername] = useState<string | null>(null);
  const [device, setDevice] = useState<MyDevice | null | undefined>(undefined);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [tab, setTab] = useState<Tab>(params.get("tab") === "requests" ? "requests" : "chats");
  const [openId, setOpenId] = useState<number | null>(null);
  const [error, setError] = useState<ReactNode>("");

  const refresh = useCallback(async () => {
    try {
      const res = await api.get("/dm/conversations");
      setConversations(res.data.conversations);
    } catch (e) {
      setError(errorDetail(e, "Couldn't load your messages"));
    }
  }, []);

  useEffect(() => {
    void (async () => {
      try {
        const me = await api.get("/profile/me");
        setUsername(me.data.username);
        setDevice((await loadDevice(me.data.username)) ?? null);
      } catch (e) {
        setError(errorDetail(e, "Couldn't open messages: log in, and allow site storage"));
        setDevice(null);
      }
    })();
  }, []);

  useEffect(() => {
    if (!device) return;
    void refresh();
    const to = params.get("to");
    if (!to) return;
    void (async () => {
      try {
        const res = await api.post("/dm/conversations", { username: to });
        setOpenId(res.data.id);
        await refresh();
      } catch (e) {
        setError(errorDetail(e, "") || <>Couldn&apos;t message <span className="keep-case">{to}</span></>);
      }
    })();
  }, [device, params, refresh]);

  useLiveEvents(["dm"], () => void refresh());

  const shown = conversations.filter((c) => (tab === "requests" ? isIncomingRequest(c) : !isIncomingRequest(c)));
  const requests = conversations.filter(isIncomingRequest).length;

  return (
    <main style={{ padding: 20, maxWidth: 720, margin: "auto" }}>
      <FloatingButtons topOnly={openId !== null} />
      <h1>Messages</h1>
      <p style={{ color: "var(--muted)", marginTop: 0 }}>🔒 End-to-end encrypted. Only you and the other person can read these.</p>
      {error && <p role="alert">{error}</p>}
      {username && device === null && <DeviceSetup username={username} onReady={setDevice} />}
      {device && openId !== null && (
        <>
          <button onClick={() => setOpenId(null)} style={{ marginBottom: 8 }}>← All messages</button>
          <ConversationView key={openId} conversationId={openId} device={device} onChanged={() => void refresh()} onLeave={() => setOpenId(null)} />
        </>
      )}
      {device && openId === null && (
        <>
          <div role="tablist" style={{ display: "flex", gap: 8, marginBottom: 8 }}>
            <button role="tab" aria-selected={tab === "chats"} onClick={() => setTab("chats")}>Chats</button>
            <button role="tab" aria-selected={tab === "requests"} onClick={() => setTab("requests")}>
              Requests{requests ? ` (${requests})` : ""}
            </button>
          </div>
          {shown.length === 0 && (
            <p>{tab === "requests" ? "No message requests." : "No conversations yet. Open someone's profile and choose Message."}</p>
          )}
          <ul style={{ listStyle: "none", padding: 0 }}>
            {shown.map((c) => (
              <li key={c.id}>
                <button
                  onClick={() => setOpenId(c.id)}
                  style={{ width: "100%", textAlign: "left", padding: 10, border: "none", borderBottom: "1px solid #eee", background: "none", color: "var(--ink)", cursor: "pointer", fontWeight: c.unread ? 700 : 400 }}
                >
                  <span className="keep-case">{c.username}</span>
                  {c.status === "request" && c.requested_by_me && <span style={{ color: "var(--muted)" }}> · request sent</span>}
                  {c.unread > 0 && <span style={{ color: "var(--accent)" }}> · {c.unread} new</span>}
                </button>
              </li>
            ))}
          </ul>
          {username && <RecoveryBackup username={username} />}
        </>
      )}
      {!username && !error && <p>Loading…</p>}
      <p style={{ marginTop: 24 }}><Link href="/settings/blocked">Blocked accounts</Link></p>
    </main>
  );
}
