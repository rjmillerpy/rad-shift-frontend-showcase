"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import api from "@/lib/api";
import LearningNav from "@/components/feedMode/LearningNav";
import {
  CalendarIcon, LockIcon, ReturnIcon, SavedDate,
} from "@/components/feedMode/SavedDetails";
import {
  CALL_LIMIT, CALLS, LOOKING_BACK, confidenceLabels, outcomeLabels,
  type Call, type Calls, type LookingBack, type Outcome,
} from "@/components/feedMode/learning";
import s from "@/components/feedMode/learning.module.css";
import CallForm from "./CallForm";

type CallProps = { call: Call; refresh: () => void };
type Calibration = LookingBack["calibration"];
const outcomes = Object.keys(outcomeLabels) as Outcome[];

export default function CallsPage() {
  const { token } = useAuth();
  return token ? (
    <Suspense fallback={<p role="status">loading…</p>}>
      <Journal key={token} />
    </Suspense>
  ) : null;
}

function useJournal() {
  const [version, setVersion] = useState(0);
  const [calls, setCalls] = useState<Calls | null>(null);
  const [calibration, setCalibration] = useState<Calibration>(null);
  const [failed, setFailed] = useState(false);
  const [summaryFailed, setSummaryFailed] = useState(false);
  const refresh = () => setVersion(previous => previous + 1);

  useEffect(() => {
    let current = true;
    api.get<Calls>(CALLS).then(({ data }) => {
      if (!current) return;
      setCalls(data);
      setFailed(false);
    }).catch(() => {
      if (current) setFailed(true);
    });
    api.get<LookingBack>(LOOKING_BACK).then(({ data }) => {
      if (!current) return;
      setCalibration(data.calibration);
      setSummaryFailed(false);
    }).catch(() => {
      if (!current) return;
      setCalibration(null);
      setSummaryFailed(true);
    });
    return () => { current = false; };
  }, [version]);

  return { calls, calibration, failed, summaryFailed, refresh };
}

function Journal() {
  const params = useSearchParams();
  const raw = params.get("post") ?? "";
  const id = Number(raw);
  const postId = /^\d+$/.test(raw) && Number.isSafeInteger(id) && id > 0 ? id : null;
  const { calls, calibration, failed, summaryFailed, refresh } = useJournal();
  return (
    <main className={s.page}>
      <header className={s.row}>
        <div className={s.brand}>
          <span className={s.mark}><CalendarIcon /></span>
          <div>
            <h1>your calls</h1>
            <div className={s.meta}>things you thought might happen</div>
          </div>
        </div>
        <span className={s.privacy}><LockIcon />just you</span>
      </header>
      <LearningNav current="/calls" />
      <div className={`${s.columns} ${s.equal}`}>
        <div className={s.stack}>
          <CallForm key={postId ?? "new"} postId={postId} refresh={refresh} />
          {calls && calls.open.length > 0 && <ComingUp items={calls.open} refresh={refresh} />}
        </div>
        <div className={s.stack}>
          {!calls && !failed && <p role="status">loading…</p>}
          {(failed || summaryFailed) && (
            <div role="alert">couldn’t load that. <button onClick={refresh}>try again?</button></div>
          )}
          {calls?.due.map(call => <DueCall key={call.id} call={call} refresh={refresh} />)}
          {calibration && <Pattern value={calibration} />}
        </div>
      </div>
      {calls && calls.settled.length > 0 && (
        <article id="settled" className={`${s.tile} ${s.settled}`} tabIndex={-1}>
          <h2>calls you settled</h2>
          {calls.settled.map(call => (
            <SettledCall key={call.id} call={call} refresh={refresh} />
          ))}
        </article>
      )}
    </main>
  );
}

function Pattern({ value }: { value: NonNullable<Calibration> }) {
  const { confidence, happened, total } = value;
  return (
    <article className={s.tile}>
      <h2>looking back</h2>
      <p>{`when you said “${confidenceLabels[confidence]}”, it happened ${happened} of the last ${total} times.`}</p>
      <a href="#settled">see those calls</a>
    </article>
  );
}

function DeleteCall({ call, refresh, disabled }: CallProps & { disabled?: boolean }) {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function remove() {
    if (busy || disabled) return;
    setBusy(true);
    setFailed(false);
    try {
      await api.delete(`${CALLS}/${call.id}`);
      refresh();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  if (!confirm) return (
    <button className={s.quiet} disabled={disabled} onClick={() => setConfirm(true)}>
      delete
    </button>
  );
  return (
    <div className={s.row}>
      <span>delete this call?</span>
      <button disabled={busy || disabled} onClick={remove}>yes</button>
      <button disabled={busy} onClick={() => {
        setConfirm(false);
        setFailed(false);
      }}>no</button>
      {failed && <span role="alert">couldn’t delete that. try again?</span>}
    </div>
  );
}

function useSettle({ call, refresh }: CallProps) {
  const [note, setNote] = useState("");
  const [showNote, setShowNote] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function settle(outcome: Outcome) {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      await api.post(`${CALLS}/${call.id}/settle`, {
        outcome,
        ...(showNote && note.trim() && { note }),
      });
      refresh();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return { note, setNote, showNote, setShowNote, busy, failed, settle };
}

function DueCall(props: CallProps) {
  const { call } = props;
  const action = useSettle(props);
  return (
    <article className={s.tile}>
      <div className={s.remember}><ReturnIcon />you wanted to check on this</div>
      <p className={s.quote}>“<span className={`${s.words} keep-case`}>{call.text}</span>”</p>
      <div className={s.meta}>
        you · <SavedDate at={call.created_at} />
        {call.confidence && ` · ${confidenceLabels[call.confidence]}`}
      </div>
      {call.post_id !== null && (
        <Link href={`/agora/${call.post_id}`}>see the original post</Link>
      )}
      <div className={`${s.divider} ${s.dueActions}`}>
        <h2>how’d it go?</h2>
        <button aria-expanded={action.showNote} disabled={action.busy}
          onClick={() => action.setShowNote(!action.showNote)}>
          {action.showNote ? "hide note" : "add a note"}
        </button>
        {action.showNote && (
          <label className={s.field}>
            anything to remember about it?
            <textarea className="keep-case" rows={2} maxLength={CALL_LIMIT}
              disabled={action.busy} value={action.note}
              onChange={e => action.setNote(e.target.value)} />
          </label>
        )}
        <div className={s.pair}>
          {outcomes.map(outcome => (
            <button key={outcome} disabled={action.busy}
              className={outcome === "happened" || outcome === "didnt" ? s.key : undefined}
              onClick={() => action.settle(outcome)}>
              {outcomeLabels[outcome]}
            </button>
          ))}
        </div>
        {action.failed && <p role="alert">couldn’t save that. try again?</p>}
      </div>
      <DeleteCall {...props} disabled={action.busy} />
    </article>
  );
}

function ComingUp({ items, refresh }: { items: Call[]; refresh: () => void }) {
  return (
    <article className={s.tile}>
      <h2>coming up</h2>
      {items.map(call => (
        <div className={s.entry} key={call.id}>
          <SavedDate at={call.due_at} />
          <div>
            <p className={`${s.words} keep-case`}>{call.text}</p>
            <DeleteCall call={call} refresh={refresh} />
          </div>
        </div>
      ))}
    </article>
  );
}

function SettledCall(props: CallProps) {
  const { call } = props;
  return (
    <div className={`${s.entry} ${s.settledRow}`}>
      {call.settled_at !== null && <SavedDate at={call.settled_at} />}
      <div className={s.callDetail}>
        <strong className={`${s.words} keep-case`}>{call.text}</strong>
        {call.outcome && <span className={s.meta}>{outcomeLabels[call.outcome]}</span>}
        {call.note && (
          <p className={`${s.meta} ${s.words} keep-case`}>{call.note}</p>
        )}
      </div>
      <DeleteCall {...props} />
    </div>
  );
}
