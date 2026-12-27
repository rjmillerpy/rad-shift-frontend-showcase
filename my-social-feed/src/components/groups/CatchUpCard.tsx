"use client";

import { useEffect, useRef, useState } from "react";
import api from "@/lib/api";
import type { CatchUp } from "@/types/group";
import { when } from "@/lib/dates";
import s from "@/components/learning/groupLearning.module.css";
import layout from "./chatLayout.module.css";

/** Fetch once per room visit, independently of message refreshes and channel changes. */
export function useCatchUp(chatId: number) {
  const [result, setResult] = useState<{ id: number; value: CatchUp } | null>(null);
  const dismissed = useRef<number | null>(null);
  useEffect(() => {
    let active = true;
    dismissed.current = null;
    async function load() {
      try {
        const { data } = await api.get<CatchUp>(`/groups/${chatId}/catch-up`);
        if (active && dismissed.current !== chatId && data.digest && data.unread >= 500) {
          setResult({ id: chatId, value: data });
        }
      } catch {
        // An optional digest must never prevent opening the conversation.
      }
    }
    void load();
    return () => { active = false; };
  }, [chatId]);
  return {
    catchUp: result?.id === chatId ? result.value : null,
    dismiss: () => { dismissed.current = chatId; setResult(null); },
  };
}

type Props = {
  value: CatchUp;
  dismiss: () => void;
  onJump: (id: number | null) => void;
};

export default function CatchUpCard({ value, dismiss, onJump }: Readonly<Props>) {
  const [expanded, setExpanded] = useState(false);
  const d = value.digest;
  if (!d || value.unread < 500) return null;
  const sections = [
    { title: "pins", items: d.pins.map((p) => ({
      id: p.message_id, text: `${p.username} · ${p.text || "pinned message"}`,
    })) },
    { title: "polls", items: d.polls.map((p) => ({
      id: p.message_id, text: `${p.question} · ${p.closed ? "closed" : `closes ${when(p.closes_at)}`}`,
    })) },
    { title: "events", items: d.events.map((e) => ({
      id: e.message_id, text: `${e.title} · ${when(e.starts_at)}`,
    })) },
    { title: "busiest threads", items: d.threads.map((t) => ({
      id: t.root_id, text: `${t.text || "thread"} · ${t.replies} ${t.replies === 1 ? "reply" : "replies"}`,
    })) },
  ].filter(({ items }) => items.length > 0);

  return <section aria-label="catch-up" className={`surface ${s.tile} ${layout.catchUp}`} data-role="panel">
    <div className={s.spread}>
      <h3>{value.unread.toLocaleString("en-US")} messages since you were last here</h3>
      <button type="button" onClick={dismiss}>dismiss</button>
    </div>
    <div className={s.row}>
      <button type="button" aria-expanded={expanded}
        onClick={() => setExpanded(!expanded)}>catch me up</button>
      <button type="button" onClick={() => onJump(null)}>just take me to the newest</button>
    </div>
    {expanded && sections.length === 0 && (
      <p>No pins, polls, events or busy threads, just conversation.</p>
    )}
    {expanded && sections.map(({ title, items }) => <section key={title}>
      <h3>{title}</h3>
      {items.map(({ id, text }) => <a key={id} href={`#message-${id}`}
        onClick={(e) => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
          e.preventDefault();
          onJump(id);
        }}>{text}</a>)}
    </section>)}
  </section>;
}
