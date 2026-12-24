"use client";
import { useRef, useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import type { ChatEvent } from "@/types/group";
import s from "@/components/learning/groupLearning.module.css";
import layout from "./chatLayout.module.css";
import { display, localZone, now, unix, wall } from "./eventTime";
import AudienceReview from "./AudienceReview";

type Props = {
  kind: "poll" | "event";
  chatId: number;
  announce?: boolean;
  channel?: number;
  edit?: { id: number; event: ChatEvent };
  onWait?: (at: number) => void;
  close: () => void;
  saved: () => void;
};

const day = 86400;

export default function ToolForm({ kind, chatId, channel, announce, edit, onWait, close, saved }: Props) {
  const [review, setReview] = useState<Record<string, unknown> | null>(null);
  const poll = kind === "poll";
  const event = edit?.event;
  const [title, setTitle] = useState(event?.title ?? "");
  const [options, setOptions] = useState(["", ""]);
  const [duration, setDuration] = useState("24");
  const [custom, setCustom] = useState("");
  const [zone, setZone] = useState(event?.time_zone ?? localZone());
  const [start, setStart] = useState(event ? wall(event.starts_at, zone) : "");
  const [end, setEnd] = useState(event ? wall(event.ends_at, zone) : "");
  const [place, setPlace] = useState(event?.location ?? "");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fields = useRef<Array<HTMLInputElement | null>>([]);
  const deadline = () => duration === "custom" ? unix(custom, localZone()) : now() + Number(duration) * 3600;
  const preview = deadline();
  const heading = poll ? "make a poll" : edit ? "change event" : "make an event";

  function focusOption(i: number) {
    requestAnimationFrame(() => fields.current[i]?.focus());
  }

  const base = `/groups/${chatId}/${kind}s`;

  async function submit() {
    if (busy || review) return;
    const name = title.trim();
    if (!name) return setError(poll ? "add a question." : "add a title.");
    const scope = channel ? { channel_id: channel } : {};
    let body;
    if (poll) {
      const choices = options.map((o) => o.trim());
      if (choices.some((o) => !o) || new Set(choices.map((o) => o.toLowerCase())).size !== choices.length)
        return setError("give each option a different answer.");
      const closes_at = deadline();
      if (!(closes_at >= now() + 60 && closes_at <= now() + 7 * day))
        return setError("pick a time between a minute and 7 days from now.");
      body = { ...scope, question: name, options: choices, closes_at };
    } else {
      try { new Intl.DateTimeFormat("en", { timeZone: zone }); }
      catch { return setError("pick a valid time zone."); }
      const starts_at = unix(start, zone, event?.starts_at);
      const ends_at = unix(end, zone, event?.ends_at);
      if (!(starts_at > now() && starts_at <= now() + 365 * day))
        return setError("pick a start in the next year. check the time zone too.");
      if (!(ends_at > starts_at && ends_at <= starts_at + 14 * day))
        return setError("end after the start, within 14 days.");
      const times = { starts_at, ends_at, location: place.trim() };
      body = edit ? times : { ...scope, ...times, title: name, time_zone: zone };
    }
    if (announce && !edit) {
      setError("");
      setReview(body);
      return;
    }
    await save(body);
  }

  async function save(body: Record<string, unknown>) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (edit) await api.put(`${base}/${edit.id}`, body);
      else await api.post(base, body);
      close();
      saved();
    } catch (e) {
      setReview(null);
      const res = (e as { response?: { status: number; headers?: Record<string, string> } }).response;
      const at = Number(res?.headers?.["x-next-send-at"] ?? res?.headers?.["X-Next-Send-At"]);
      if (res?.status === 429 && Number.isFinite(at) && at > 0) {
        onWait?.(at);
        setError("you can send again at " + display(at));
      } else setError(errorDetail(e, "couldn’t save.").toLowerCase());
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={layout.toolGrid}>
      <form className={`surface ${s.tile} ${s.form}`} data-role="panel" aria-label={heading}
        onSubmit={(e) => { e.preventDefault(); void submit(); }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            if (!busy) close();
          }
        }}>
        <h3>{heading}</h3>
        <fieldset disabled={busy} className={layout.fields}>
          {edit ? <strong className="keep-case">{title}</strong> :
            <label>{poll ? "question" : "title"}
              <input autoFocus required maxLength={poll ? 200 : 80} value={title}
                onChange={(e) => setTitle(e.target.value)} />
            </label>}
          {poll ? <>
            <strong>options</strong>
            {options.map((option, i) => (
              <div key={i} className={layout.option}>
                <input required maxLength={80} aria-label={`option ${i + 1}`}
                  ref={(node) => { fields.current[i] = node; }} value={option}
                  onChange={(e) => setOptions(options.map((v, j) => i === j ? e.target.value : v))} />
                {i >= 2 && <button type="button" aria-label={`remove option ${i + 1}`}
                  onClick={() => {
                    setOptions(options.filter((_, j) => j !== i));
                    focusOption(i - 1);
                  }}>remove</button>}
              </div>
            ))}
            {options.length < 6 && <button type="button" onClick={() => {
              setOptions([...options, ""]);
              focusOption(options.length);
            }}>＋ add an option</button>}
            <label>closes
              <select value={duration} onChange={(e) => setDuration(e.target.value)}>
                <option value="1">1 hour</option>
                <option value="24">24 hours</option>
                <option value="72">3 days</option>
                <option value="custom">custom</option>
              </select>
            </label>
            {duration === "custom" && <label>close within 7 days
              <input type="datetime-local" required value={custom} onChange={(e) => setCustom(e.target.value)} />
            </label>}
            {Number.isFinite(preview) && <small>{display(preview)} · {localZone()}</small>}
            <div className={layout.note}><strong>secret ballot</strong><br />
              pick one. change it till the poll closes. totals show after that.</div>
          </> : <>
            <label>starts
              <input autoFocus={!!edit} type="datetime-local" step="1" required value={start}
                onChange={(e) => setStart(e.target.value)} />
            </label>
            <label>ends
              <input type="datetime-local" step="1" required value={end}
                onChange={(e) => setEnd(e.target.value)} />
            </label>
            <label>time zone
              <input list={edit ? undefined : "chat-zones"} required readOnly={!!edit}
                value={zone} onChange={(e) => setZone(e.target.value)} />
            </label>
            {!edit && <datalist id="chat-zones">
              {Intl.supportedValuesOf?.("timeZone").map((z) => <option key={z} value={z} />)}
            </datalist>}
            <small>everyone sees this in their own time zone.</small>
            <label>place (optional)<input value={place} onChange={(e) => setPlace(e.target.value)} /></label>
          </>}
          <div className={s.row}>
            <button className={s.primary}>
              {edit ? "save changes" : announce ? "review post" : "post " + kind}
            </button>
            <button type="button" onClick={close}>cancel</button>
          </div>
        </fieldset>
        {error && <p role="alert">{error}</p>}
      </form>
      {poll && <aside>
        <div className={`surface ${s.tile} ${layout.preview}`} data-role="panel">
          <small>preview · chat poll</small>
          <h3 className="keep-case">{title || "your question"}</h3>
          {options.map((o, i) => <div key={i} className={`surface ${s.item} keep-case`}
            data-role="panel">{o || `option ${i + 1}`}</div>)}
          {Number.isFinite(preview) && <small>secret · closes {display(preview)}</small>}
        </div>
        <p className={layout.note}>for a ban or an admin decision, use moderation votes in people, rules and log.</p>
      </aside>}
      {review && <AudienceReview chatId={chatId}
        onCancel={() => setReview(null)} onPublish={() => save(review)}>
        <article className={`surface ${layout.announcement}`} data-role="panel">
          <small>{kind}</small>
          <h3 className="keep-case">{title}</h3>
          {poll ? options.map((option, i) => <p key={i} className="keep-case">{option}</p>)
            : <p className="keep-case">{start} – {end} · {zone} · {place}</p>}
          {poll && <small>closes {display(Number(review.closes_at))}</small>}
        </article>
      </AudienceReview>}
    </div>
  );
}
