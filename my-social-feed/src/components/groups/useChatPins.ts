"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import type { ChatMessage } from "@/types/group";

export function useChatPins(
  chatId: number, channel: number, enabled: boolean, count: number,
  admin: boolean, revision: number, onChanged: () => void,
) {
  const [items, setItems] = useState<ChatMessage[]>([]);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [limit, setLimit] = useState("");
  const [loading, setLoading] = useState(false);
  const [known, setKnown] = useState(false);
  const turn = useRef(0);
  const origin = useRef<HTMLButtonElement | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const base = `/groups/${chatId}`;
  const pinned = useMemo(() => new Set(items.map((m) => m.id)), [items]);

  const load = useCallback(async () => {
    const mine = ++turn.current;
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get(`${base}/pins`, { params: { channel } });
      if (mine !== turn.current) return;
      setItems(data.messages);
      setKnown(true);
    } catch (e) {
      if (mine === turn.current) setError(errorDetail(e, "couldn’t load pins.").toLowerCase());
    } finally {
      if (mine === turn.current) setLoading(false);
    }
  }, [base, channel]);

  useEffect(() => {
    if (enabled && (open || (admin && count > 0))) void load();
    else {
      setItems([]);
      setKnown(false);
      setLoading(false);
    }
    return () => { ++turn.current; };
  }, [enabled, open, admin, count, revision, load]);

  useEffect(() => {
    if (open) heading.current?.focus();
  }, [open]);

  function show(trigger: HTMLButtonElement) {
    origin.current = trigger;
    setOpen(true);
  }

  function close() {
    setOpen(false);
    setLimit("");
    origin.current?.focus();
  }

  async function change(message: ChatMessage, on: boolean, trigger: HTMLButtonElement) {
    if (!enabled || !admin || busy) return;
    setBusy(true);
    setError("");
    try {
      await api.put(`${base}/messages/${message.id}/pin`, { on });
      setLimit("");
      if (open) heading.current?.focus();
      setItems((prev) => on
        ? [message, ...prev.filter((m) => m.id !== message.id)]
        : prev.filter((m) => m.id !== message.id));
      onChanged();
    } catch (e) {
      const status = (e as { response?: { status?: number } }).response?.status;
      if (status === 409) {
        setLimit(errorDetail(e, "unpin one first.").toLowerCase());
        show(trigger);
        if (open) void load();
      } else setError(errorDetail(e, "couldn’t change that pin.").toLowerCase());
    } finally {
      setBusy(false);
    }
  }

  return {
    items, pinned, open, busy, loading, limit, error, heading, show, close, load,
    change: enabled && admin && (known || count === 0) ? change : undefined,
  };
}
