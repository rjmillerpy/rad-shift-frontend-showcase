"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import { useLiveEvents } from "@/hooks/useLiveEvents";
import type { Chat, ChatMessage, ChatOverview } from "@/types/group";

// How many pages a refresh re-reads, so edits to older loaded messages show too.
const MAX_REFRESH_PAGES = 5;
type Page = { messages: ChatMessage[]; has_more: boolean };
type Scope = { channel?: number; thread?: number };

async function getPage(chatId: number, scope: Scope, before?: number): Promise<Page> {
  const { data } = await api.get(`/groups/${chatId}/messages`, {
    params: { ...scope, ...(before !== undefined && { before }) },
  });
  return { messages: data.messages, has_more: data.has_more };
}

/** The newest messages, back to `oldest` (the oldest one already on screen). */
async function getBackTo(
  chatId: number, scope: Scope, oldest: number | null,
): Promise<Page> {
  const page = await getPage(chatId, scope);
  for (let n = 1; n < MAX_REFRESH_PAGES; n++) {
    const first = page.messages[0]?.id;
    if (!page.has_more || first === undefined || oldest === null || first <= oldest) break;
    const older = await getPage(chatId, scope, first);
    page.messages = [...older.messages, ...page.messages];
    page.has_more = older.has_more;
  }
  return page;
}

/** One chat and its messages, kept current by live events. */
export function useChat(chatId: number, channel = 0) {
  const [chat, setChat] = useState<Chat | null>(null);
  const [overview, setOverview] = useState<ChatOverview | null>(null);
  const [toolsError, setToolsError] = useState("");
  const [revision, setRevision] = useState(0);
  const [page, setPage] = useState<Page>({ messages: [], has_more: false });
  const [loaded, setLoaded] = useState("");
  const scopeKey = `${chatId}/${channel}`;
  const [error, setError] = useState("");
  const turn = useRef(0);
  const oldest = useRef<number | null>(null);
  const missed = useRef(false);

  const refresh = useCallback(async () => {
    const mine = ++turn.current;
    try {
      const toolsRequest = Promise.resolve().then(async () => {
        const { data } = await api.get(`/groups/${chatId}/tools`);
        return data?.tools ? data as ChatOverview : null;
      }).catch(() => null);
      const [about, fresh, tools] = await Promise.all([
        api.get(`/groups/${chatId}`),
        getBackTo(chatId, channel ? { channel } : {}, oldest.current),
        toolsRequest,
      ]);
      if (mine !== turn.current) return; // a later refresh is already on its way
      setChat(about.data);
      if (tools) {
        setOverview(tools);
        setToolsError("");
      } else {
        setToolsError("couldn’t refresh chat tools.");
      }
      setLoaded(scopeKey);
      setRevision((n) => n + 1);
      setPage((prev) => {
        const first = fresh.messages[0]?.id;
        const kept = first === undefined || !fresh.has_more ? [] : prev.messages.filter((m) => m.id < first);
        return { messages: [...kept, ...fresh.messages], has_more: kept.length ? prev.has_more : fresh.has_more };
      });
      setError("");
    } catch (e) {
      if (mine !== turn.current) return;
      const status = (e as { response?: { status?: number } }).response?.status;
      if (status === 403 || status === 404) {
        setChat(null);
        setOverview(null);
      }
      setError(errorDetail(e, "Couldn't load this chat"));
    }
  }, [chatId, channel, scopeKey]);

  const loadOlder = useCallback(async () => {
    const first = page.messages[0]?.id;
    if (first === undefined || loaded !== scopeKey) return;
    const mine = turn.current;
    try {
      const older = await getPage(chatId, channel ? { channel } : {}, first);
      if (mine !== turn.current) return;
      oldest.current = older.messages[0]?.id ?? first;
      setPage((prev) => {
        const known = new Set(prev.messages.map((m) => m.id));
        return { messages: [...older.messages.filter((m) => !known.has(m.id)), ...prev.messages], has_more: older.has_more };
      });
    } catch (e) {
      if (mine === turn.current) setError(errorDetail(e, "Couldn't load older messages"));
    }
  }, [chatId, channel, page.messages, loaded, scopeKey]);

  useEffect(() => {
    oldest.current = null;
    setPage({ messages: [], has_more: false });
    setLoaded("");
    setError("");
    void refresh();
    // Reading a message marks it read, so a tab in the background waits.
    const back = () => {
      if (document.hidden || !missed.current) return;
      missed.current = false;
      void refresh();
    };
    document.addEventListener("visibilitychange", back);
    return () => {
      ++turn.current;
      document.removeEventListener("visibilitychange", back);
    };
  }, [refresh]);

  useLiveEvents(["group"], (event) => {
    if (event.chat_id !== chatId) return;
    if (document.hidden) missed.current = true;
    else void refresh();
  });

  return {
    chat, overview, toolsError, revision, refresh, loadOlder, error,
    messages: loaded === scopeKey ? page.messages : [],
    hasMore: loaded === scopeKey && page.has_more,
    loading: loaded !== scopeKey,
  };
}

/** Separate pagination and request lifetime for the open thread. */
export function useThread(chatId: number, root: number, revision: number) {
  const [page, setPage] = useState<Page>({ messages: [], has_more: false });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const oldest = useRef<number | null>(null);
  const turn = useRef(0);

  const refresh = useCallback(async () => {
    const mine = ++turn.current;
    try {
      const fresh = await getBackTo(chatId, { thread: root }, oldest.current);
      if (mine !== turn.current) return;
      setPage((prev) => {
        const first = fresh.messages[0]?.id;
        const kept = first === undefined || !fresh.has_more
          ? [] : prev.messages.filter((m) => m.id < first);
        return {
          messages: [...kept, ...fresh.messages],
          has_more: kept.length ? prev.has_more : fresh.has_more,
        };
      });
      setError("");
    } catch (e) {
      if (mine === turn.current) setError(errorDetail(e, "couldn’t load replies."));
    } finally {
      if (mine === turn.current) setLoading(false);
    }
  }, [chatId, root]);

  useEffect(() => {
    void refresh();
    return () => { ++turn.current; };
  }, [refresh, revision]);

  async function loadOlder() {
    const first = page.messages[0]?.id;
    if (first === undefined) return;
    const mine = turn.current;
    try {
      const older = await getPage(chatId, { thread: root }, first);
      if (mine !== turn.current) return;
      oldest.current = older.messages[0]?.id ?? first;
      setPage((prev) => {
        const known = new Set(prev.messages.map((m) => m.id));
        return { messages: [...older.messages.filter((m) => !known.has(m.id)),
          ...prev.messages], has_more: older.has_more };
      });
    } catch (e) {
      if (mine === turn.current) setError(errorDetail(e, "couldn’t load older replies."));
    }
  }

  return { ...page, loading, error, refresh, loadOlder };
}
