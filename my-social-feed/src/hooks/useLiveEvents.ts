"use client";
import { useEffect, useRef } from "react";
import { subscribe, type LiveEvent } from "@/lib/realtime";

/** Call `onEvent` for each live event of these types while mounted. */
export function useLiveEvents(types: string[], onEvent: (event: LiveEvent) => void): void {
  const handler = useRef(onEvent);
  handler.current = onEvent;
  const key = types.join(",");
  useEffect(() => {
    const wanted = new Set(key.split(","));
    return subscribe((event) => {
      if (wanted.has(event.type)) handler.current(event);
    });
  }, [key]);
}
