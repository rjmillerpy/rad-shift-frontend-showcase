"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import ReportButton from "@/components/ReportButton";
import { when } from "@/lib/dates";
import { isAdmin, outranks, type Chat, type ChatMessage } from "@/types/group";
import type { Act } from "./ActDialog";
import { MessageBody } from "./MessagePreview";
import { systemLine } from "./SystemLine";
import { EventCard, PollCard } from "./ToolCards";
import { GameCard } from "./Games";
import { linkButton, quiet } from "./styles";
import layout from "./chatLayout.module.css";

export const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🔥"];

export type MessageTools = {
  readOnly?: boolean;
  onThread?: (message: ChatMessage, trigger: HTMLButtonElement) => void;
  onGame?: (message: ChatMessage, trigger: HTMLButtonElement) => void;
  openThread?: number;
  pinned?: ReadonlySet<number>;
  onPin?: (message: ChatMessage, on: boolean, trigger: HTMLButtonElement) => void;
};

type Props = MessageTools & {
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

export default function MessageItem({
  chat, message: m, onReply, onAct, onChanged, readOnly,
  onThread, onGame, openThread, pinned, onPin,
}: Readonly<Props>) {
  const [more, setMore] = useState(false);
  const [reacting, setReacting] = useState(false);
  const [error, setError] = useState("");
  const [opening, setOpening] = useState(false);
  const reactButton = useRef<HTMLButtonElement>(null);
  const item = useRef<HTMLLIElement>(null);
  const announcement = chat.kind === "announce" && !m.thread_of;
  const poster = chat.members.find((p) => p.username === m.username)?.poster;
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
    if (reacting) reactButton.current?.focus();
    void run(() => api.put(`${base}/reaction`, { emoji, on }));
  };

  async function allowReplies() {
    if (opening || !chat.i_post || m.thread || !announcement) return;
    setOpening(true);
    setError("");
    try {
      await api.put(`${base}/thread/open`);
      item.current?.focus({ preventScroll: true });
      onChanged();
    } catch (e) {
      setError(errorDetail(e, "couldn’t open this thread."));
    } finally {
      setOpening(false);
    }
  }

  if (m.kind === "system") {
    return <li style={{ ...quiet, textAlign: "center", margin: "10px 0" }}>{systemLine(m.text ?? "", [chat.name, ...chat.members.map((p) => p.username)])}</li>;
  }
  const theirRole = chat.members.find((p) => p.username === m.username)?.role ?? "member";
  const readers = m.mine ? chat.members.filter((p) => p.username !== chat.my_username && (p.read_up_to ?? 0) >= m.id) : [];

  return (
    <li
      ref={item}
      id={`message-${m.id}`}
      tabIndex={-1}
      className={announcement ? `surface ${layout.message} ${layout.announcement}` : layout.message}
      data-role={announcement ? "panel" : undefined}
      data-mine={!announcement && m.mine}
      onKeyDown={(e) => {
        if (e.key !== "Escape" || !reacting || e.defaultPrevented) return;
        e.preventDefault();
        e.stopPropagation();
        setReacting(false);
        reactButton.current?.focus();
      }}
    >
      <div style={quiet}>
        {m.username && m.state !== "blocked" ? <Link href={`/profile/${encodeURIComponent(m.username)}`} className="keep-case" style={{ fontWeight: 700 }}>{m.username}</Link> : "Someone"}
        {announcement && m.state === "ok" && poster &&
          <span className={layout.poster}>poster</span>}
        {" · "}{when(m.created_at)}{m.from_before && " · from the earlier chat"}
      </div>
      {m.state !== "ok" ? (
        <p className={`surface ${layout.bubble} ${layout.unavailable}`}
          data-role="panel"
          style={{ ...quiet, fontStyle: "italic" }}>
          {placeholder(m)}{" "}
          {!readOnly && m.state === "removed" && isAdmin(chat.my_role) && (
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
          {m.kind === "poll" && m.poll ? (
            <PollCard chatId={chat.id} message={m} poll={m.poll}
              readOnly={readOnly} onChanged={onChanged} />
          ) : m.kind === "event" && m.event ? (
            <EventCard chatId={chat.id} message={m} event={m.event}
              readOnly={readOnly} onChanged={onChanged} />
          ) : m.kind === "game" && m.game ? (
            <GameCard game={m.game} mine={m.mine}
              onOpen={onGame ? (button) => onGame(m, button) : undefined} />
          ) : (
            <MessageBody message={m} />
          )}
          <div className={layout.actions}>
            {m.reactions.map((r) => (
              <button key={r.emoji} className={layout.reaction} type="button" disabled={readOnly} aria-pressed={r.mine} title={r.usernames.join(", ")} aria-label={`${r.emoji} ${r.count}, ${r.mine ? "take yours back" : "add yours"}`} onClick={() => react(r.emoji, !r.mine)}>
                {r.emoji} {r.count}
              </button>
            ))}
            {!readOnly && <>
              {!announcement && <button type="button" style={linkButton}
                onClick={() => onReply(m)}>Reply</button>}
              <button type="button" ref={reactButton} style={linkButton}
                aria-expanded={reacting} onClick={() => setReacting((open) => !open)}>React</button>
              {!announcement && onThread && !m.thread_of && !m.thread && (
                <button type="button" style={linkButton}
                  onClick={(e) => onThread(m, e.currentTarget)}>start a thread</button>
              )}
              {announcement && chat.i_post && !m.thread && poster !== false && (
                <button type="button" style={linkButton} disabled={opening}
                  onClick={() => void allowReplies()}>
                  {opening ? "opening…" : "open a thread"}
                </button>
              )}
            </>}
            {!readOnly && m.mine && <button type="button" style={linkButton} onClick={() => void run(() => api.delete(base))}>Delete</button>}
            {!readOnly && !m.mine && m.username && outranks(chat.my_role, theirRole) && (
              <button type="button" style={linkButton} onClick={() => onAct({ kind: "remove", username: m.username ?? "", messageId: m.id })}>Remove</button>
            )}
            {!m.mine && <ReportButton endpoint={`${base}/report`} subject="message" />}
            {!readOnly && onPin && isAdmin(chat.my_role) && (
              <span onKeyDown={(e) => {
                if (more && e.key === "Escape") {
                  e.stopPropagation();
                  setMore(false);
                  e.currentTarget.querySelector("button")?.focus();
                }
              }}>
                <button type="button" aria-label={`more for message ${m.id}`}
                  aria-expanded={more} onClick={() => setMore(!more)}>•••</button>
                {more && <button type="button" onClick={(e) => {
                  const trigger = e.currentTarget.previousElementSibling as HTMLButtonElement;
                  setMore(false);
                  trigger.focus();
                  onPin(m, !pinned?.has(m.id), trigger);
                }}>{pinned?.has(m.id) ? "unpin" : "pin"}</button>}
              </span>
            )}
          </div>
          {announcement && !m.thread && <small style={quiet}>reactions only</small>}
          {onThread && !m.thread_of && m.thread && (
            <button type="button" className={`surface ${layout.threadLink}`}
              data-role="button" aria-expanded={openThread === m.id}
              onClick={(e) => onThread(m, e.currentTarget)}>
              {announcement
                ? m.thread.closed ? "read closed thread" : "reply in thread"
                : <>
                  {m.thread.replies} {m.thread.replies === 1 ? "reply" : "replies"} ·{" "}
                  {openThread === m.id ? "thread open" : "open thread"}
                </>}
            </button>
          )}
          {!readOnly && reacting && <div role="group" aria-label="reactions">
            {QUICK_REACTIONS.map((emoji, index) => (
              <button key={emoji} autoFocus={index === 0} type="button"
                aria-label={`React ${emoji}`} onClick={() => react(emoji, true)}>
                {emoji}
              </button>
            ))}
          </div>}
        </>
      )}
      {readers.length > 0 && <div style={quiet}>Seen by <span className="keep-case">{readers.map((p) => p.username).join(", ")}</span></div>}
      {error && <p role="alert">{error}</p>}
    </li>
  );
}
