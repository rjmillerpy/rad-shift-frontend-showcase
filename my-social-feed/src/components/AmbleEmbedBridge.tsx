"use client";
import { useEffect } from "react";
import { useInsideAmble } from "@/hooks/useInsideAmble";
import { requestClose, shouldCloseOnKey } from "@/lib/ambleEmbed";

/**
 * On every page: when it is open inside Amble, Escape asks Amble to close
 * it, as Escape closes anything else in the town. Renders nothing.
 */
export default function AmbleEmbedBridge() {
  const inside = useInsideAmble();
  useEffect(() => {
    if (!inside) return;
    const onKey = (event: KeyboardEvent) => {
      if (shouldCloseOnKey(event)) requestClose(window);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [inside]);
  return null;
}
