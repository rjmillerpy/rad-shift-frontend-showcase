"use client";
import { useEffect, useId, useRef, useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import type { ChatMessage, ChatPoll, ChatEvent, Answer } from "@/types/group";
import s from "@/components/learning/groupLearning.module.css";
import layout from "./chatLayout.module.css";
import { display, download, hostRange, localZone, wall } from "./eventTime";
import ToolForm from "./ToolForm";

type Props = {
  chatId: number;
  message: ChatMessage;
  readOnly?: boolean;
  onChanged: () => void;
};

function useAction(onChanged: () => void) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);

  async function run(call: () => Promise<unknown>, done: () => void) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await call();
      done();
      onChanged();
    } catch (e) {
      setError(errorDetail(e, "couldn’t save.").toLowerCase());
      if ((e as { response?: { status: number } }).response?.status === 403) onChanged();
    } finally {
      setBusy(false);
    }
  }

  return { busy, error, heading, run };
}

function Results({ options, totals }: { options: string[]; totals: number[] }) {
  const sum = totals.reduce((a, b) => a + b, 0);
  const high = Math.max(...totals);
  const tied = high > 0 && totals.filter((n) => n === high).length > 1;
  return <>
    {tied && <strong>tie</strong>}
    {options.map((option, i) => <div key={i}>
      <div className={s.spread}><span className="keep-case">{option}</span><b>{totals[i]}</b></div>
      <div aria-hidden="true" className={layout.bar}>
        <div style={{ width: `${100 * totals[i] / (sum || 1)}%` }} />
      </div>
    </div>)}
    <small>{sum} {sum === 1 ? "vote" : "votes"} · no names</small>
  </>;
}

export function PollCard({ chatId, message: m, poll, readOnly, onChanged }: Props & { poll: ChatPoll }) {
  const name = useId();
  const { busy, error, heading, run } = useAction(onChanged);
  const [saved, setSaved] = useState(poll.my_choice);
  const [choice, setChoice] = useState(poll.my_choice);
  const [changing, setChanging] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const group = useRef<HTMLFieldSetElement>(null);
  const change = useRef<HTMLButtonElement>(null);
  const base = `/groups/${chatId}/polls/${m.id}`;
  const off = cancelled || poll.cancelled;

  useEffect(() => {
    setSaved(poll.my_choice);
    setChoice(poll.my_choice);
    setChanging(false);
  }, [poll.my_choice]);

  function ballot(value: number | null) {
    void run(() => api.put(base + "/ballot", { choice: value }), () => {
      setSaved(value);
      setChoice(value);
      setChanging(false);
      heading.current?.focus();
    });
  }

  return (
    <article className={`surface ${s.tile} ${layout.toolCard}`}
      data-role="panel" data-mine={m.mine}>
      <small>chat poll · {off ? "cancelled" : poll.closed ? "closed" : "secret ballot"}</small>
      <h3 ref={heading} tabIndex={-1} className="keep-case">{m.text}</h3>
      {!off && <small>{poll.closed ? "closed" : "closes"} {display(poll.closes_at)} · {localZone()}</small>}
      {!off && poll.closed && poll.totals && <Results options={poll.options} totals={poll.totals} />}
      {!off && !poll.closed && <>
        <div role="status">{saved !== null && <>your vote · {poll.options[saved]}</>}</div>
        {(saved === null || changing) && <fieldset ref={group} disabled={busy || readOnly}
          className={layout.fields} onKeyDown={(e) => {
            if (e.key === "Escape" && changing && !busy) {
              e.preventDefault();
              setChoice(saved);
              setChanging(false);
              requestAnimationFrame(() => change.current?.focus());
            }
          }}>
          <legend>choose one</legend>
          {poll.options.map((option, i) => (
            <label key={i} className={`surface ${s.choice} keep-case`} data-role="button">
              <input type="radio" name={name} checked={choice === i} onChange={() => setChoice(i)} />
              {option}
            </label>
          ))}
          {!readOnly && <button className={s.primary} disabled={choice === null}
            onClick={() => ballot(choice)}>vote</button>}
        </fieldset>}
        {!readOnly && saved !== null && !changing && <div className={s.row}>
          <button ref={change} disabled={busy} onClick={() => {
            setChanging(true);
            requestAnimationFrame(() => group.current?.querySelector<HTMLInputElement>(":checked")?.focus());
          }}>change vote</button>
          <button disabled={busy} onClick={() => ballot(null)}>take it back</button>
        </div>}
        {m.mine && !readOnly && <button disabled={busy} onClick={() =>
          void run(() => api.post(base + "/cancel"), () => {
            setCancelled(true);
            heading.current?.focus();
          })}>cancel poll</button>}
      </>}
      {error && <p role="alert">{error}</p>}
    </article>
  );
}

const labels = { going: "going", maybe: "maybe", cant: "can’t" };

export function EventCard({ chatId, message: m, event, readOnly, onChanged }: Props & { event: ChatEvent }) {
  const { busy, error, heading, run } = useAction(onChanged);
  const [editing, setEditing] = useState(false);
  const [answer, setAnswer] = useState(event.my_answer);
  const [check, setCheck] = useState(event.reconfirm);
  const [cancelled, setCancelled] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const base = `/groups/${chatId}/events/${m.id}`;
  const off = cancelled || event.cancelled;
  const active = !off && !event.over && !readOnly;
  const zone = localZone();
  const host = event.time_zone;
  const startDiffers = wall(event.starts_at, zone) !== wall(event.starts_at, host);
  const dateDiffers = [event.starts_at, event.ends_at].some((t) =>
    wall(t, zone).slice(0, 10) !== wall(t, host).slice(0, 10));
  const range = (z: string) => display(event.starts_at, z) + " – " + display(event.ends_at, z);
  const totals = m.mine && !off && event.host_totals;

  useEffect(() => {
    setAnswer(event.my_answer);
    setCheck(event.reconfirm);
  }, [event.my_answer, event.reconfirm, event.changed_at]);

  function rsvp(value: Answer | null) {
    void run(() => api.put(base + "/rsvp", { answer: value }), () => {
      setAnswer(value);
      setCheck(false);
      if (!value) heading.current?.focus();
    });
  }

  return (
    <div className={layout.toolGrid}>
      <article className={`surface ${s.tile} ${layout.toolCard}`}
        data-role="panel" data-mine={m.mine}>
        <div aria-hidden="true" className={layout.walk} />
        <small>{off ? "cancelled" : event.over ? "over" : "event"} · hosted by {m.username}</small>
        <h3 ref={heading} tabIndex={-1} className="keep-case">{event.title}</h3>
        <strong>{range(zone)}</strong>
        <small>your time · {zone}</small>
        {startDiffers && <small>host’s time: {hostRange(event.starts_at, event.ends_at, host)} · {host}
          {dateDiffers && " · different date"}</small>}
        {event.location && <span className="keep-case">⌖ {event.location}</span>}
        {!off && event.change_note && <small>{event.change_note}</small>}
        {active && <>
          {check && <strong role="status" className={layout.note}>this changed: check your answer</strong>}
          <div className={s.row} role="group" aria-label="coming along?">
            {(Object.keys(labels) as Answer[]).map((key) => (
              <button key={key} disabled={busy} aria-pressed={answer === key}
                onClick={() => rsvp(key)}>{labels[key]}</button>
            ))}
          </div>
          <small>only you see your answer. the host sees totals.</small>
          <div role="status">{answer && <>saved · {labels[answer]}</>}</div>
          {answer && <button disabled={busy} onClick={() => rsvp(null)}>clear answer</button>}
        </>}
        {!off && <button onClick={() => download(m.id, event)}>add to calendar</button>}
        {active && m.mine && <div className={s.row}>
          <button ref={trigger} disabled={busy} aria-expanded={editing}
            onClick={() => setEditing(!editing)}>change event</button>
          <button disabled={busy || editing} onClick={() =>
            void run(() => api.post(base + "/cancel"), () => {
              setCancelled(true);
              heading.current?.focus();
            })}>cancel event</button>
        </div>}
        {error && <p role="alert">{error}</p>}
      </article>
      {m.mine && <aside>
        {totals && <section className={`surface ${s.tile} ${layout.hostCard}`} data-role="panel">
          <small>host view</small>
          <h3>rough headcount</h3>
          <p className={s.spread}>going <b>{totals.going}</b></p>
          <p className={s.spread}>maybe <b>{totals.maybe}</b></p>
          <small>no names.</small>
        </section>}
        {editing && active && <ToolForm kind="event" chatId={chatId} edit={{ id: m.id, event }}
          close={() => { setEditing(false); trigger.current?.focus(); }} saved={onChanged} />}
      </aside>}
    </div>
  );
}
