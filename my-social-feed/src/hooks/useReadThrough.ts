import { useEffect, useRef } from "react";
import { trackMoment } from "@/lib/readingMoments";

/**
 * Reports a long read opened once `ready`, and finished when the returned
 * ref's element (put just after the text) scrolls into view, once per `key`.
 */
export function useReadThrough<T extends Element>(ready: boolean, key: string) {
  const end = useRef<T | null>(null);

  useEffect(() => {
    if (!ready) return;
    trackMoment("read_opened");
    const el = end.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        trackMoment("read_finished");
        observer.disconnect();
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [ready, key]);

  return end;
}
