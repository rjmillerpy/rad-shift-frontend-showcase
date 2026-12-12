"use client";
import React, { useCallback, useEffect, useState } from "react";
import api from "@/lib/api";
import type { Dunk } from "@/types/dunk";
import DunkOverlay from "./DunkOverlay";

export const DUNK_CHECK_MS = 120_000;

/**
 * On every page for signed-in people: asks now and then for ratio moments
 * not yet shown (the server sends none unless Dunk mode is on), plays each
 * once and tells the server it was seen.
 */
export default function DunkWatcher() {
  const [queue, setQueue] = useState<Dunk[]>([]);

  useEffect(() => {
    const check = () => {
      if (!localStorage.getItem("token") || document.visibilityState === "hidden") return;
      api.get("/posts/dunks")
        .then((res) => {
          const incoming: Dunk[] = res?.data?.dunks ?? [];
          setQueue((current) => [...current, ...incoming.filter((d) => !current.some((c) => c.key === d.key))]);
        })
        .catch(() => { /* signed out or offline: try again next time */ });
    };
    check();
    const timer = setInterval(check, DUNK_CHECK_MS);
    return () => clearInterval(timer);
  }, []);

  const current = queue[0];
  const done = useCallback(() => {
    if (!current) return;
    api.post("/posts/dunks/seen", { keys: [current.key] }).catch(() => { /* shown again next time */ });
    setQueue((rest) => rest.slice(1));
  }, [current]);

  return current ? <DunkOverlay key={current.key} dunk={current} onDone={done} /> : null;
}
