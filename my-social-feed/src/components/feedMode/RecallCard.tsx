"use client";

import { useEffect, useId, useState } from "react";
import { AnimatePresence, motion, useIsPresent, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import api from "@/lib/api";
import { SavedDate, ReturnIcon } from "./SavedDetails";
import s from "./learning.module.css";

type TodayCard = {
  id: number;
  post_id: number;
  question: string | null;
  excerpt: string;
  author_username: string;
  saved_at: number;
};

export default function RecallCard() {
  const { token } = useAuth();
  return token ? <Today key={token} /> : null;
}

function Today() {
  const reduced = useReducedMotion();
  const [card, setCard] = useState<TodayCard | null>(null);

  useEffect(() => {
    let current = true;
    async function load() {
      await Promise.resolve();
      if (!current) return;
      try {
        const { data } = await api.get<{ card: TodayCard | null }>("/learning/today");
        if (current) setCard(data.card);
      } catch {
        // Keep the feed quiet when the suggestion is unavailable.
      }
    }
    void load();
    return () => { current = false; };
  }, []);

  const item = card && (
    <Suggestion key={card.id} card={card} dismiss={() => setCard(null)} />
  );
  return reduced ? item : <AnimatePresence>{item}</AnimatePresence>;
}

function Suggestion({ card, dismiss }: { card: TodayCard; dismiss: () => void }) {
  const reduced = useReducedMotion();
  const present = useIsPresent();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function answer(result: "got_it" | "not_yet" | "another_time") {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      await api.post(`/learning/cards/${card.id}/answer`, { result });
      dismiss();
    } catch {
      setBusy(false);
      setFailed(true);
    }
  }

  const article = (
    <article className={s.tile} aria-label="remember this?">
      <div className={s.remember}><ReturnIcon />remember this?</div>
      <div className={s.row}>
        <span aria-hidden="true" className={`${s.avatar} keep-case`}>
          {Array.from(card.author_username).slice(0, 2).join("")}
        </span>
        <div>
          <strong className="keep-case">{card.author_username}</strong>
          <div className={s.meta}>you saved this on <SavedDate at={card.saved_at} /></div>
        </div>
      </div>
      <h3 className={s.question}>
        {card.question === null ? "what was this one about?" : (
          <span className="keep-case">{card.question}</span>
        )}
      </h3>
      <div className={s.row}>
        <button type="button" className={s.key} aria-expanded={open}
          aria-controls={id} onClick={() => setOpen(!open)}>
          {open ? "hide answer" : "show me"}
          <span aria-hidden="true">{open ? "⌃" : "⌄"}</span>
        </button>
        <button type="button" disabled={busy} onClick={() => answer("another_time")}>
          another time
        </button>
      </div>
      <div id={id} hidden={!open}>
        {open && (
          <>
            <blockquote className="keep-case">{card.excerpt}</blockquote>
            <div className={s.answers}>
              <button type="button" disabled={busy}
                onClick={() => answer("got_it")}>remembered</button>
              <button type="button" disabled={busy}
                onClick={() => answer("not_yet")}>show me again</button>
            </div>
          </>
        )}
      </div>
      {failed && <p role="alert">couldn’t save that. try again?</p>}
      <Link href={`/agora/${card.post_id}`}>read the post</Link>
    </article>
  );

  if (reduced) return article;
  return (
    <motion.div
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      style={{ display: "flow-root", overflow: present ? "visible" : "hidden" }}
      inert={!present}
    >
      {article}
    </motion.div>
  );
}
