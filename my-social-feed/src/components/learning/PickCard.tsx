"use client";

import { useId, useRef, useState } from "react";
import PickArt from "./PickArt";
import type { Pick } from "./picks";
import s from "./picks.module.css";

type Props = {
  item: Pick;
  busy: boolean;
  onLike: (item: Pick) => Promise<void>;
  onSkip?: () => Promise<boolean>;
  past?: boolean;
};

function Reveal({ label, text }: { label: string; text: string }) {
  const [shown, setShown] = useState(false);
  const id = useId();

  return (
    <div>
      <button type="button" aria-expanded={shown} aria-controls={id}
        onClick={() => setShown(!shown)}>
        {shown ? `hide ${label}` : `show ${label}`}
      </button>
      <div id={id} hidden={!shown}>
        {shown && <p className="keep-case">{text}</p>}
      </div>
    </div>
  );
}

function KindIcon({ puzzle }: { puzzle: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none"
      stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
      {puzzle ? (
        <path d="M3 4H9A3 3 0 0 1 15 4H21V10A3 3 0 0 0 21 16V21H15A3 3 0 0 0 9 21H3V15A3 3 0 0 0 3 9Z" />
      ) : (
        <path d="M12 6Q7 3 2 4V19Q7 18 12 21Q17 18 22 19V4Q17 3 12 6V21M5 9 9 10M15 10 19 9M5 13 9 14M15 14 19 13" />
      )}
    </svg>
  );
}

export default function PickCard({ item, onLike, onSkip, busy, past }: Props) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const bodyId = useId();
  const heading = useRef<HTMLHeadingElement>(null);
  const puzzle = item.kind === "puzzle";

  async function skip() {
    if (!onSkip || busy) return;
    if (await onSkip()) {
      setOpen(false);
      heading.current?.focus();
    }
  }

  return (
    <article className={s.card} aria-labelledby={titleId}>
      <div className={s.kind}>
        <KindIcon puzzle={puzzle} />
        {past ? item.kind : `${item.kind} of the day`}
      </div>
      <PickArt art={item.art} />
      <h3 id={titleId} ref={heading} tabIndex={-1} className="keep-case">
        {item.title}
      </h3>
      <p className="keep-case">{item.teaser}</p>
      {item.why && (
        <p className={s.why}>
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none"
            stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <path d="M3 2H13V14L8 10.5 3 14Z" />
          </svg>
          <span className="keep-case">{item.why}</span>
        </p>
      )}
      <div className={s.actions}>
        <button type="button" className={s.primary}
          aria-controls={bodyId} aria-expanded={open}
          onClick={() => setOpen(!open)}>
          {open ? "close" : puzzle ? "take a look" : "read it"}
        </button>
        {onSkip && (
          <button type="button" disabled={busy} onClick={skip}>
            something else
          </button>
        )}
      </div>
      <div id={bodyId} hidden={!open}>
        {open && (
          <div className={s.body} key={item.id}>
            <p className="keep-case">{item.body}</p>
            {puzzle && item.hint && (
              <Reveal label="hint" text={item.hint} />
            )}
            {puzzle && item.answer && (
              <Reveal label="answer" text={item.answer} />
            )}
            <button type="button" className={s.like}
              aria-pressed={item.liked} disabled={busy}
              onClick={() => onLike(item)}>
              <span aria-hidden="true">{item.liked ? "♥" : "♡"}</span>
              into it
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
