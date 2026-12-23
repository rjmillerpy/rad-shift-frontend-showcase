"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export function useGroupLearning<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const generation = useRef(0);
  const locked = useRef(false);

  const refresh = useCallback(async () => {
    const request = ++generation.current;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await load();
      if (request === generation.current) setData(result);
    } catch {
      if (request === generation.current) {
        setData(null);
        setError("couldn’t load this right now.");
      }
    } finally {
      if (request === generation.current) {
        locked.current = false;
        setBusy(false);
      }
    }
  }, [load]);

  useEffect(() => {
    void refresh();
    return () => { generation.current += 1; };
  }, [refresh]);

  async function change(
    save: () => Promise<T | void>,
    message: string,
    done?: () => void,
  ) {
    if (locked.current) return;
    locked.current = true;
    const request = ++generation.current;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const result = await save();
      if (request !== generation.current) return;
      done?.();
      setNotice(message);
      if (result !== undefined) setData(result);
      else await refresh();
    } catch (reason) {
      if (request !== generation.current) return;
      const status = (reason as { response?: { status?: number } })?.response?.status;
      if (status === 401 || status === 404) setData(null);
      setError(status === 409
        ? "something changed. reload and try again."
        : status === 422 ? "check the details and try again."
        : "couldn’t save that. try again.");
    } finally {
      if (request === generation.current) {
        locked.current = false;
        setBusy(false);
      }
    }
  }

  return { data, busy, error, notice, refresh, change };
}
