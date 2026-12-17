"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import { useLiveEvents } from "@/hooks/useLiveEvents";
import type { Chat, ChatMessage } from "@/types/group";

// How many pages a refresh re-reads, so edits to older loaded messages show too.
const MAX_REFRESH_PAGES = 5;
type Page = { messages: ChatMessage[]; has_more: boolean };

async function getPage(chatId: number, before?: number): Promise<Page> {
  const res = await api.get(`/groups/${chatId}/messages`, { params: before ? { before } : {} });
  return res.data;
}

/** The newest messages, back to `oldest` (the oldest one already on screen). */
async function getBackTo(chatId: number, oldest: number | null): Promise<Page> {
  const page = await getPage(chatId);
  for (let n = 1; n < MAX_REFRESH_PAGES; n++) {
    const first = page.messages[0]?.id;
    if (!page.has_more || first === undefined || oldest === null || first <= oldest) break;
    const older = await getPage(chatId, first);
    page.messages = [...older.messages, ...page.messages];
    page.has_more = older.has_more;
  }
  return page;
}

/** One chat and its messages, kept current by live events. */
export function useChat(chatId: number) {
  const [chat, setChat] = useState<Chat | null>(null);
  const [page, setPage] = useState<Page>({ messages: [], has_more: false });
  const [error, setError] = useState("");
  const turn = useRef(0);
  const oldest = useRef<number | null>(null);
  const missed = useRef(false);

  const refresh = useCallback(async () => {
    const mine = ++turn.current;
    try {
      const [about, fresh] = await Promise.all([api.get(`/groups/${chatId}`), getBackTo(chatId, oldest.current)]);
      if (mine !== turn.current) return; // a later refresh is already on its way
      setChat(about.data);
      setPage((prev) => {
        const first = fresh.messages[0]?.id;
        const kept = first === undefined || !fresh.has_more ? [] : prev.messages.filter((m) => m.id < first);
        return { messages: [...kept, ...fresh.messages], has_more: kept.length ? prev.has_more : fresh.has_more };
      });
      setError("");
    } catch (e) {
      if (mine !== turn.current) return;
      const status = (e as { response?: { status?: number } }).response?.status;
      if (status === 403 || status === 404) setChat(null); // removed, banned, or the chat ended
      setError(errorDetail(e, "Couldn't load this chat"));
    }
  }, [chatId]);

  const loadOlder = useCallback(async () => {
    const first = page.messages[0]?.id;
    if (first === undefined) return;
    try {
      const older = await getPage(chatId, first);
      oldest.current = older.messages[0]?.id ?? first;
      setPage((prev) => {
        const known = new Set(prev.messages.map((m) => m.id));
        return { messages: [...older.messages.filter((m) => !known.has(m.id)), ...prev.messages], has_more: older.has_more };
      });
    } catch (e) {
      setError(errorDetail(e, "Couldn't load older messages"));
    }
  }, [chatId, page.messages]);

  useEffect(() => {
    void refresh();
    // Reading a message marks it read, so a tab in the background waits.
    const back = () => {
      if (document.hidden || !missed.current) return;
      missed.current = false;
      void refresh();
    };
    document.addEventListener("visibilitychange", back);
    return () => document.removeEventListener("visibilitychange", back);
  }, [refresh]);

  useLiveEvents(["group"], (event) => {
    if (event.chat_id !== chatId) return;
    if (document.hidden) missed.current = true;
    else void refresh();
  });

  return { chat, messages: page.messages, hasMore: page.has_more, error, refresh, loadOlder };
}
