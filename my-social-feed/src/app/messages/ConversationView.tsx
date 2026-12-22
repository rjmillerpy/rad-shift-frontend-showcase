"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import Link from "next/link";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import {
  b64,
  decryptMessage,
  encryptMessage,
  messageKey,
  safetyCode,
  type EncryptedMessage,
  type MyDevice,
  byCodeUnit,
} from "@/lib/dmCrypto";
import { useLiveEvents } from "@/hooks/useLiveEvents";
import type { Conversation } from "@/types/dm";

export const MAX_MESSAGE_CHARS = 2000;
type Shown = EncryptedMessage & { text: string | null };

/** Their device keys as last seen here; a change shows a warning (trust on first use). */
function knownKey(conv: Conversation): string {
  return `dm-known-devices:${conv.me_id}:${conv.id}`;
}

function theirKeys(conv: Conversation): string {
  return conv.devices.filter((d) => !d.mine).map((d) => d.public_key).sort(byCodeUnit).join(",");
}

type Props = { conversationId: number; device: MyDevice; onChanged: () => void; onLeave: () => void };

export default function ConversationView({ conversationId, device, onChanged, onLeave }: Props) {
  const [conv, setConv] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Shown[]>([]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const [keysChanged, setKeysChanged] = useState(false);
  const [code, setCode] = useState<string | null>(null);
  const [reporting, setReporting] = useState<number | null>(null);
  const [reason, setReason] = useState("");
  const [notice, setNotice] = useState("");
  const sending = useRef(false);

  const loadConversation = useCallback(async (): Promise<Conversation> => {
    const res = await api.get(`/dm/conversations/${conversationId}`);
    const next: Conversation = res.data;
    const seen = localStorage.getItem(knownKey(next));
    const now = theirKeys(next);
    if (seen === null) localStorage.setItem(knownKey(next), now);
    else if (seen !== now) setKeysChanged(true);
    setConv(next);
    return next;
  }, [conversationId]);

  const loadMessages = useCallback(async () => {
    const res = await api.get(`/dm/conversations/${conversationId}/messages`, { params: { device_id: device.id } });
    const raw: EncryptedMessage[] = res.data.messages;
    const shown = await Promise.all(
      raw.map(async (m) => ({ ...m, text: await decryptMessage(m, conversationId, device).catch(() => null) })),
    );
    setMessages(shown);
    onChanged();
  }, [conversationId, device, onChanged]);

  useEffect(() => {
    void (async () => {
      try {
        await loadConversation();
        await loadMessages();
      } catch (e) {
        setError(errorDetail(e, "Couldn't open this conversation"));
      }
    })();
  }, [loadConversation, loadMessages]);

  useLiveEvents(["dm"], (event) => {
    if (event.conversation_id === conversationId) void loadMessages();
  });

  const send = async () => {
    const text = draft.trim();
    if (!conv || !text || sending.current) return;
    sending.current = true;
    setError("");
    try {
      let current = conv;
      for (let attempt = 0; attempt < 2; attempt++) {
        const { body } = await encryptMessage(text, current.id, current.me_id, device.id, current.devices);
        try {
          await api.post(`/dm/conversations/${current.id}/messages`, body);
          setDraft("");
          await loadMessages();
          return;
        } catch (e) {
          // Someone's devices changed since we loaded: fetch them and encrypt again, once.
          if (attempt === 0 && axios.isAxiosError(e) && e.response?.status === 409) {
            current = await loadConversation();
            continue;
          }
          throw e;
        }
      }
    } catch (e) {
      setError(errorDetail(e, "Couldn't send"));
    } finally {
      sending.current = false;
    }
  };

  const showCode = async () => {
    if (conv) setCode(await safetyCode(conv.devices.map((d) => d.public_key)));
  };

  const acceptKeys = () => {
    if (conv) localStorage.setItem(knownKey(conv), theirKeys(conv));
    setKeysChanged(false);
  };

  const report = async (message: Shown) => {
    try {
      const key = await messageKey(message, device);
      await api.post(`/dm/messages/${message.id}/report`, { key: b64(key), reason: reason.trim() });
      setNotice("Reported. Moderators see only that one message.");
      setReporting(null);
      setReason("");
    } catch (e) {
      setError(errorDetail(e, "Couldn't report"));
    }
  };

  const decide = async (action: "accept" | "delete" | "block") => {
    if (!conv) return;
    try {
      if (action === "accept") await api.post(`/dm/conversations/${conv.id}/accept`);
      if (action === "delete") await api.delete(`/dm/conversations/${conv.id}`);
      if (action === "block") await api.post(`/blocks/${encodeURIComponent(conv.username)}`);
      onChanged();
      if (action === "accept") await loadConversation();
      else onLeave();
    } catch (e) {
      setError(errorDetail(e, "Couldn't do that"));
    }
  };

  if (!conv) return error ? <p role="alert">{error}</p> : <p>Loading…</p>;
  const incoming = conv.status === "request" && !conv.requested_by_me;
  return (
    <section aria-label={`Conversation with ${conv.username}`}>
      <h2 style={{ marginBottom: 4 }}>
        <Link className="keep-case" href={`/profile/${encodeURIComponent(conv.username)}`}>{conv.username}</Link>
      </h2>
      <button onClick={() => void showCode()} style={{ fontSize: 13 }}>Safety code</button>
      {code && (
        <p style={{ fontFamily: "monospace" }}>
          <span className="keep-case">{code}</span>
          <br />
          <span style={{ fontFamily: "inherit", color: "#555" }}>If <span className="keep-case">{conv.username}</span> sees the same code, nobody is listening in.</span>
        </p>
      )}
      {keysChanged && (
        <div role="alert" style={{ background: "#fff4d6", border: "1px solid #e0b54a", padding: 8, margin: "8px 0" }}>
          <span className="keep-case">{conv.username}</span>&apos;s devices changed since you last talked: a new phone or browser, usually. To be sure, compare
          safety codes with them. <button onClick={acceptKeys}>Got it</button>
        </div>
      )}
      {incoming && (
        <div style={{ background: "#eef3ff", padding: 8, margin: "8px 0" }}>
          <span className="keep-case">{conv.username}</span> wants to message you. Accept to reply; deleting doesn&apos;t tell them.{" "}
          <button onClick={() => void decide("accept")}>Accept</button>{" "}
          <button onClick={() => void decide("delete")}>Delete</button>{" "}
          <button onClick={() => void decide("block")}>Block</button>
        </div>
      )}
      <ol style={{ listStyle: "none", padding: 0, maxHeight: "55vh", overflowY: "auto" }}>
        {messages.map((m) => {
          const mine = m.sender_id === conv.me_id;
          return (
            <li key={m.id} style={{ display: "flex", flexDirection: "column", alignItems: mine ? "flex-end" : "flex-start", margin: "6px 0" }}>
              <span
                style={{
                  background: mine ? "#2b6cb0" : "#eee",
                  color: mine ? "#fff" : "#111",
                  padding: "6px 10px",
                  borderRadius: 12,
                  maxWidth: "80%",
                  whiteSpace: "pre-wrap",
                  overflowWrap: "anywhere",
                }}
              >
                {m.text != null ? <span className="keep-case">{m.text}</span> : <em>🔒 Can&apos;t be read on this device</em>}
              </span>
              {!mine && m.text !== null && reporting !== m.id && (
                <button onClick={() => setReporting(m.id)} style={{ fontSize: 12, background: "none", border: "none", color: "#555", textDecoration: "underline", cursor: "pointer" }}>
                  Report
                </button>
              )}
              {reporting === m.id && (
                <span style={{ fontSize: 13 }}>
                  <input
                    aria-label="Why are you reporting this message?"
                    placeholder="Why?"
                    maxLength={500}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />{" "}
                  <button disabled={!reason.trim()} onClick={() => void report(m)}>Send report</button>{" "}
                  <button onClick={() => setReporting(null)}>Cancel</button>
                  <br />
                  This shows moderators this one message, nothing else.
                </span>
              )}
            </li>
          );
        })}
      </ol>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
        style={{ display: "flex", gap: 8 }}
      >
        <textarea
          aria-label={`Message ${conv.username}`}
          value={draft}
          maxLength={MAX_MESSAGE_CHARS}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
          rows={2}
          style={{ flex: 1 }}
        />
        <button type="submit" disabled={!draft.trim()}>Send</button>
      </form>
    </section>
  );
}
