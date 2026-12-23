"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import PostCard from "@/components/PostCard";
import {
  fewerOtherSide,
  getOtherSide,
  getOtherSideWhy,
} from "@/components/learning/picks";
import type { Post } from "@/types/post";
import { OtherSideSlot, type CardProps } from "./OtherSideSlot";
import s from "./otherSide.module.css";

export function useOtherSide(enabled: boolean, token: string | null) {
  const request = useRef<{
    token: string;
    result: Promise<Post | null>;
  } | null>(null);
  const [result, setResult] = useState<{
    token: string;
    post: Post | null;
    dismissed: boolean;
  } | null>(null);

  useEffect(() => {
    if (!token) {
      request.current = null;
      setResult(null);
      return;
    }
    if (!enabled) return;

    let current = true;
    if (request.current?.token !== token) {
      request.current = {
        token,
        result: getOtherSide().catch(() => null),
      };
    }

    void request.current.result.then(post => {
      if (!current) return;
      setResult(previous => previous?.token === token
        ? previous
        : { token, post, dismissed: false });
    });
    return () => { current = false; };
  }, [enabled, token]);

  function dismiss() {
    setResult(previous => previous && previous.token === token
      ? { ...previous, dismissed: true }
      : previous);
  }

  return {
    post: result?.token === token ? result.post : null,
    dismissed: result?.token === token && result.dismissed,
    dismiss,
  };
}

type Props = {
  post: Post;
  dismissed: boolean;
  dismiss: () => void;
} & (
  | { cardProps: CardProps; children?: never }
  | { cardProps?: never; children: ReactNode }
);

export default function OtherSideCard({
  post, cardProps, children, dismissed, dismiss,
}: Props) {
  const [open, setOpen] = useState(false);
  const [why, setWhy] = useState<string | null>(null);
  const [busy, setBusy] = useState<"why" | "fewer" | null>(null);
  const [error, setError] = useState(false);
  const menuId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const status = useRef<HTMLDivElement>(null);
  const acted = useRef(false);

  useEffect(() => {
    if (dismissed && acted.current) status.current?.focus();
  }, [dismissed]);

  async function explain() {
    if (busy) return;
    if (why) {
      setWhy(null);
      return;
    }
    setBusy("why");
    setError(false);
    try {
      setWhy(await getOtherSideWhy());
    } catch {
      setError(true);
    } finally {
      setBusy(null);
    }
  }

  async function fewer() {
    if (busy) return;
    setBusy("fewer");
    setError(false);
    try {
      await fewerOtherSide();
      acted.current = true;
      dismiss();
    } catch {
      setError(true);
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <div role="status" ref={status} tabIndex={-1} className={s.status}>
        {dismissed && "ok, fewer of those"}
      </div>
      {!dismissed && (
        <section className={s.wrap} aria-label="from the other side">
          <div className={s.head} onKeyDown={event => {
            if (event.key === "Escape" && open) {
              event.stopPropagation();
              setOpen(false);
              trigger.current?.focus();
            }
          }}>
            <div className={s.row}>
              <span className={s.label}>
                <svg width="17" height="17" viewBox="0 0 24 24"
                  fill="none" stroke="currentColor" strokeWidth="1.8"
                  strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M3 6H6C11 6 13 18 18 18H21M17 14 21 18 17 22M3 18H6C8 18 9 16 10 15M14 9C15 7 16 6 18 6H21M17 2 21 6 17 10" />
                </svg>
                from the other side
              </span>
              <button type="button" ref={trigger} aria-label="more options"
                aria-controls={menuId} aria-expanded={open}
                onClick={() => setOpen(!open)}>…</button>
            </div>
            <div id={menuId} hidden={!open}>
              <div className={s.options}>
                <button type="button" disabled={!!busy}
                  aria-expanded={why !== null} onClick={explain}>
                  why am i seeing this
                </button>
                <button type="button" disabled={!!busy} onClick={fewer}>
                  fewer like this
                </button>
              </div>
              <div role="status">{busy === "why" ? "loading…" : why}</div>
              {error && <p role="alert">couldn’t do that. try again?</p>}
            </div>
          </div>
          <OtherSideSlot.Provider value={null}>
            {cardProps
              ? <PostCard {...cardProps} post={post} index={20} />
              : <div className={s.preview}>{children}</div>}
          </OtherSideSlot.Provider>
        </section>
      )}
    </>
  );
}
