"use client";
import { useState } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import ReportButton from "@/components/ReportButton";
import { proxyIfNeeded } from "@/lib/utils";
import { when } from "@/lib/dates";
import { isAdmin, outranks, type Chat, type ChatMessage } from "@/types/group";
import type { Act } from "./ActDialog";
import SharedPost from "./SharedPost";
import { systemLine } from "./SystemLine";
import { linkButton, quiet } from "./styles";

export const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🔥"];

type Props = {
  chat: Chat;
  message: ChatMessage;
  onReply: (message: ChatMessage) => void;
  onAct: (act: Act) => void;
  onChanged: () => void;
};

function placeholder(message: ChatMessage): string {
  if (message.state === "deleted") return "Deleted message";
  if (message.state === "blocked") return "Message from someone you've blocked";
  return `Message removed. ${message.removed_rule ?? ""}`;
}

export default function MessageItem({ chat, message: m, onReply, onAct, onChanged }: Readonly<Props>) {
  const [reacting, setReacting] = useState(false);
  const [error, setError] = useState("");
  const base = `/groups/${chat.id}/messages/${m.id}`;

  const run = async (call: () => Promise<unknown>) => {
    setError("");
    try {
      await call();
      onChanged();
    } catch (e) {
      setError(errorDetail(e, "Couldn't do that"));
    }
  };
  const react = (emoji: string, on: boolean) => {
    setReacting(false);
    void run(() => api.put(`${base}/reaction`, { emoji, on }));
  };

  if (m.kind === "system") {
    return <li style={{ ...quiet, textAlign: "center", margin: "10px 0" }}>{systemLine(m.text ?? "", [chat.name, ...chat.members.map((p) => p.username)])}</li>;
  }
  const theirRole = chat.members.find((p) => p.username === m.username)?.role ?? "member";
  const readers = m.mine ? chat.members.filter((p) => p.username !== chat.my_username && (p.read_up_to ?? 0) >= m.id) : [];

  return (
    <li
      id={`message-${m.id}`}
      style={{ margin: "10px 0", padding: 6, borderRadius: 8, background: m.mentions_me ? "#fff6d9" : undefined, textAlign: m.mine ? "right" : "left" }}
    >
      <div style={quiet}>
        {m.username && m.state !== "blocked" ? <Link href={`/profile/${encodeURIComponent(m.username)}`} className="keep-case" style={{ fontWeight: 700 }}>{m.username}</Link> : "Someone"}
        {" · "}{when(m.created_at)}{m.from_before && " · from the earlier chat"}
      </div>
      {m.state !== "ok" ? (
        <p style={{ ...quiet, fontStyle: "italic", margin: "4px 0" }}>
          {placeholder(m)}{" "}
          {m.state === "removed" && isAdmin(chat.my_role) && (
            <button type="button" style={linkButton} onClick={() => void run(() => api.post(`${base}/restore`))}>Put back</button>
          )}
        </p>
      ) : (
        <>
          {m.reply_to && (
            <a href={`#message-${m.reply_to.id}`} style={{ ...quiet, display: "block", textDecoration: "none" }}>
              ↪ {m.reply_to.username ? <span className="keep-case">{m.reply_to.username}</span> : "Someone"}: {m.reply_to.text ? <span className="keep-case">{m.reply_to.text}</span> : "a message you can't see"}
            </a>
          )}
          {m.text && (
            <p className="keep-case" style={{ display: "inline-block", margin: "4px 0", padding: "6px 10px", borderRadius: 12, maxWidth: "85%", textAlign: "left", whiteSpace: "pre-wrap", overflowWrap: "anywhere", background: m.mine ? "#2b6cb0" : "#eee", color: m.mine ? "#fff" : "#111" }}>
              {m.text}
            </p>
          )}
          {m.image_url && (
            <div><img src={proxyIfNeeded(m.image_url)} crossOrigin="anonymous" alt={`Picture from ${m.username}`} style={{ maxWidth: "min(100%, 360px)", borderRadius: 10 }} /></div>
          )}
          {m.kind === "post" && (m.post
            ? <div style={{ display: "flex", justifyContent: m.mine ? "flex-end" : "flex-start" }}><SharedPost post={m.post} /></div>
            : <p style={quiet}>This post isn&apos;t available any more.</p>)}
          <div>
            {m.reactions.map((r) => (
              <button key={r.emoji} type="button" aria-pressed={r.mine} title={r.usernames.join(", ")} aria-label={`${r.emoji} ${r.count}, ${r.mine ? "take yours back" : "add yours"}`} onClick={() => react(r.emoji, !r.mine)} style={{ border: `1px solid ${r.mine ? "#2b6cb0" : "#ccc"}`, background: r.mine ? "#e3eefb" : "#fff", color: "#111", borderRadius: 12, padding: "1px 8px", marginRight: 4, cursor: "pointer" }}>
                {r.emoji} {r.count}
              </button>
            ))}
            <button type="button" style={linkButton} onClick={() => onReply(m)}>Reply</button>
            <button type="button" style={linkButton} aria-expanded={reacting} onClick={() => setReacting((open) => !open)}>React</button>
            {m.mine && <button type="button" style={linkButton} onClick={() => void run(() => api.delete(base))}>Delete</button>}
            {!m.mine && m.username && outranks(chat.my_role, theirRole) && (
              <button type="button" style={linkButton} onClick={() => onAct({ kind: "remove", username: m.username ?? "", messageId: m.id })}>Remove</button>
            )}
            {!m.mine && <ReportButton endpoint={`${base}/report`} subject="message" />}
          </div>
          {reacting && QUICK_REACTIONS.map((emoji) => (
            <button key={emoji} type="button" aria-label={`React ${emoji}`} onClick={() => react(emoji, true)} style={{ fontSize: 20, background: "none", border: "none", cursor: "pointer" }}>{emoji}</button>
          ))}
        </>
      )}
      {readers.length > 0 && <div style={quiet}>Seen by <span className="keep-case">{readers.map((p) => p.username).join(", ")}</span></div>}
      {error && <p role="alert">{error}</p>}
    </li>
  );
}
