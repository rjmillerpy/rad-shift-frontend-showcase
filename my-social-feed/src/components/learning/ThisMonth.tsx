"use client";

import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { isAdmin, type Role } from "@/types/group";
import { groupLearning, monthName, safeLink, type Bit } from "./groupLearning";
import { useGroupLearning } from "./useGroupLearning";
import s from "./groupLearning.module.css";

type Props = { chatId: number; role: Role; children: ReactNode };

function Leaf() {
  return (
    <svg className={s.leaf} aria-hidden="true" viewBox="0 0 240 150">
      <rect width="240" height="150" fill="#dce8df" />
      <circle cx="120" cy="76" r="57" fill="#eef1de" />
      <g fill="#39765b" stroke="#285b45" strokeWidth="1.5">
        <path d="M119 107Q68 108 59 63Q107 67 119 107Z" />
        <path d="M124 68Q87 58 83 24Q119 28 124 68Z" />
        <path d="M128 94Q149 52 192 53Q172 92 128 94Z" />
        <path d="M130 48Q121 23 146 9Q155 35 130 48Z" />
        <path d="M119 117Q92 107 69 126Q99 137 119 117Z" />
      </g>
      <g fill="none" strokeLinecap="round">
        <path d="M121 141Q116 92 132 43Q151 37 161 25" stroke="#234f3e" strokeWidth="3" />
        <path d="M119 107L67 70M124 68L90 31M128 94L183 60M130 48L144 16M119 117L78 125"
          stroke="#c6d9ba" strokeWidth="1.5" />
      </g>
      <g fill="#b58b58">
        <circle cx="52" cy="37" r="3" />
        <circle cx="187" cy="108" r="4" />
        <circle cx="178" cy="31" r="2" />
      </g>
    </svg>
  );
}

function BitCard({ bit }: Readonly<{ bit: Bit }>) {
  const href = safeLink(bit.link_url);
  return (
    <>
      <p className="keep-case">{bit.prompt}</p>
      {href && (
        <a className={`${s.link} keep-case`} href={href} target="_blank" rel="noopener noreferrer">
          {bit.link_label || href}
          <span aria-hidden="true"> ↗</span>
          <span className={s.sr}> opens in a new tab</span>
        </a>
      )}
    </>
  );
}

export default function ThisMonth({ chatId, role, children }: Readonly<Props>) {
  const api = useMemo(() => groupLearning(chatId), [chatId]);
  const { data, busy, error, notice, refresh, change } = useGroupLearning(api.getMonth);
  const [suggesting, setSuggesting] = useState(false);
  const [adding, setAdding] = useState(false);
  const current = data?.current;
  const full = (data?.suggestions.filter((item) => item.mine).length ?? 0) >= 3;

  function suggest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const title = String(fields.get("title")).trim();
    const blurb = String(fields.get("blurb")).trim();
    if (!title) return;
    void change(async () => {
      await api.suggest({ title, ...(blurb && { blurb }) });
    }, "suggestion added.", () => setSuggesting(false));
  }

  function addBit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const prompt = String(fields.get("prompt")).trim();
    const link_url = String(fields.get("link_url")).trim();
    const link_label = String(fields.get("link_label")).trim();
    if (!prompt || (link_url && !safeLink(link_url))) return;
    void change(async () => {
      await api.addBit({
        prompt,
        ...(link_url && { link_url }),
        ...(link_url && link_label && { link_label }),
      });
    }, "bit added.", () => setAdding(false));
  }

  return (
    <div className={s.month}>
      <div className={s.side}>
        {!data && busy && <p role="status">loading…</p>}
        {error && <div role="alert">{error} <button type="button" disabled={busy}
          onClick={() => void refresh()}>reload</button></div>}
        <div role="status">{notice}</div>
        {current ? (
          <article className={`${s.tile} ${s.current}`}>
            <Leaf />
            <div>
              <span className={s.eyebrow}>{monthName(current.month)}</span>
              <h2 className="keep-case">{current.title}</h2>
            </div>
            {current.blurb && <p className="keep-case">{current.blurb}</p>}
            <div className={s.row}>
              <button type="button" disabled={busy}
                className={current.joined ? undefined : s.primary}
                onClick={() => void change(() => api.join(current.joined),
                  current.joined ? "off your list." : "on your list.")}>
                {current.joined ? "leave" : "join in"}
              </button>
              <small>who joined and what you’ve opened stay private.</small>
            </div>
          </article>
        ) : data && (
          <div className={s.tile}>
            <h2>nothing on this month yet</h2>
            <p>suggest something, then start it whenever.</p>
          </div>
        )}
        {current && current.earlier_bits.length > 0 && (
          <details className={s.tile}>
            <summary>earlier bits</summary>
            {current.earlier_bits.map((bit) => (
              <article className={s.item} key={bit.id}>
                <small>{new Date(bit.week_of * 1000).toLocaleDateString("en-US",
                  { month: "short", day: "numeric", timeZone: "UTC" }).toLowerCase()}</small>
                <BitCard bit={bit} />
              </article>
            ))}
          </details>
        )}
      </div>
      <div className={s.thread}>
        {current && (
          <section className={`${s.tile} ${s.week}`} aria-label="this week">
            <h2>this week</h2>
            {current.this_week ? <BitCard bit={current.this_week} /> : <p>nothing here yet.</p>}
            <button type="button" aria-expanded={adding}
              onClick={() => setAdding(!adding)}>add this week’s bit</button>
            {adding && (
              <form className={s.form} onSubmit={addBit}>
                <label>something to try<textarea className="keep-case" name="prompt" required maxLength={200} /></label>
                <label>link, if you want<input className="keep-case" type="url" name="link_url"
                  pattern="https?://.+" maxLength={500} title="use http:// or https://" /></label>
                <label>link text<input className="keep-case" name="link_label" maxLength={80} /></label>
                <button className={s.primary} disabled={busy}>add bit</button>
              </form>
            )}
          </section>
        )}
        <section className={s.conversation} aria-label="in the thread">
          <h2>in the thread</h2>
          {children}
        </section>
      </div>
      {data && (
        <section className={`${s.tile} ${s.suggestions}`} aria-label="suggestions">
          <h2>next month</h2>
          <p>vote for any you like. most votes wins on the 1st.</p>
          {data.suggestions.map((item) => (
            <article key={item.id} className={s.item} aria-label={item.title}>
              <h3 className="keep-case">{item.title}</h3>
              {item.blurb && <p className="keep-case">{item.blurb}</p>}
              <small>by <span className="keep-case">{item.by}</span> · {item.votes} {item.votes === 1 ? "vote" : "votes"}</small>
              <div className={s.row}>
                <button type="button" disabled={busy}
                  onClick={() => void change(async () => { await api.vote(item.id, item.voted); },
                    item.voted ? "vote removed." : "vote added.")}>{item.voted ? "unvote" : "vote"}</button>
                {!current && <button type="button" disabled={busy} className={s.primary}
                  onClick={() => void change(() => api.start(item.id), "started.")}>start</button>}
                {(item.mine || isAdmin(role)) && <button type="button" disabled={busy}
                  onClick={() => void change(() => api.removeSuggestion(item.id), "suggestion removed.")}>remove</button>}
              </div>
            </article>
          ))}
          {full ? <p>you’ve got three suggestions up already.</p> : (
            <>
              <button type="button" aria-expanded={suggesting}
                onClick={() => setSuggesting(!suggesting)}>suggest something</button>
              {suggesting && <form className={s.form} onSubmit={suggest}>
                <label>title<input className="keep-case" name="title" required pattern=".*\S.*" maxLength={80} /></label>
                <label>a little more, if you want<textarea className="keep-case" name="blurb" maxLength={200} /></label>
                <button className={s.primary} disabled={busy}>suggest</button>
              </form>}
            </>
          )}
          {data.earlier.length > 0 && <details>
            <summary>past months</summary>
            {data.earlier.map((item) => <p key={item.month}>{monthName(item.month)} {item.month.slice(0, 4)} · <span className="keep-case">{item.title}</span></p>)}
          </details>}
        </section>
      )}
    </div>
  );
}
