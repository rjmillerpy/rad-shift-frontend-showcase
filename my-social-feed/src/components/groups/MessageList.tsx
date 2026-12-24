"use client";
import { useLayoutEffect, useRef } from "react";
import type { Chat, ChatMessage } from "@/types/group";
import type { Act } from "./ActDialog";
import MessageItem, { type MessageTools } from "./MessageItem";
import layout from "./chatLayout.module.css";
import { plainList, quiet } from "./styles";

const NEAR_BOTTOM_PX = 120;

type Props = MessageTools & {
  label?: string;
  loading?: boolean;
  chat: Chat;
  messages: ChatMessage[];
  hasMore: boolean;
  onOlder: () => void;
  onReply: (message: ChatMessage) => void;
  onAct: (act: Act) => void;
  onChanged: () => void;
};

/** Newest at the bottom. Follows new messages unless you've scrolled up, and stays put when older ones load. */
export default function MessageList({
  chat, messages, hasMore, onOlder, label = "Messages", loading, ...actions
}: Readonly<Props>) {
  const box = useRef<HTMLDivElement>(null);
  const seen = useRef<{ first?: number; height: number; atBottom: boolean }>({ height: 0, atBottom: true });

  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const first = messages[0]?.id;
    const before = seen.current;
    if (before.atBottom) el.scrollTop = el.scrollHeight;
    else if (before.first !== undefined && first !== undefined && first < before.first) el.scrollTop += el.scrollHeight - before.height;
    seen.current = { first, height: el.scrollHeight, atBottom: before.atBottom };
  }, [messages]);

  const onScroll = () => {
    const el = box.current;
    if (el) seen.current.atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
  };

  return (
    <div ref={box} onScroll={onScroll} tabIndex={0} role="log"
      aria-label={label} aria-busy={loading} className={layout.messageLog}>
      {hasMore && <button type="button" onClick={onOlder}>Show older messages</button>}
      {loading && <p style={quiet}>loading…</p>}
      {!loading && messages.length === 0 && <p style={quiet}>{actions.readOnly ? "nothing here." : "nothing here yet."}</p>}
      <ol style={plainList}>
        {messages.map((m) => <MessageItem key={m.id} chat={chat} message={m} {...actions} />)}
      </ol>
    </div>
  );
}
