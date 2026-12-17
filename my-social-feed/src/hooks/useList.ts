"use client";
import { useCallback, useEffect, useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";

/** Fetch `url` and keep its `field`; `run` makes a change, then fetches again. */
export function useList<T>(url: string, field: string) {
  const [items, setItems] = useState<T[] | null>(null);
  const [error, setError] = useState("");

  const reload = useCallback(async () => {
    try {
      const res = await api.get(url);
      setItems(res.data[field] ?? []);
    } catch (e) {
      setError(errorDetail(e, "Couldn't load this"));
    }
  }, [url, field]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const run = useCallback(
    async (change: () => Promise<unknown>): Promise<boolean> => {
      setError("");
      try {
        await change();
        await reload();
        return true;
      } catch (e) {
        setError(errorDetail(e, "Couldn't do that"));
        return false;
      }
    },
    [reload],
  );

  return { items, error, run };
}
