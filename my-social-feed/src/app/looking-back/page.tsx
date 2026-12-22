"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import api from "@/lib/api";
import LearningNav from "@/components/feedMode/LearningNav";
import { LockIcon, ReturnIcon, SavedDate } from "@/components/feedMode/SavedDetails";
import { LOOKING_BACK, outcomeLabels, type LookingBack } from "@/components/feedMode/learning";
import s from "@/components/feedMode/learning.module.css";
import HistorySettings from "./HistorySettings";

export default function LookingBackPage() {
  const { token } = useAuth();
  return token ? <History key={token} /> : null;
}

function useHistory() {
  const [data, setData] = useState<LookingBack | null>(null);
  const [failed, setFailed] = useState(false);
  const [version, setVersion] = useState(0);

  function refresh() {
    setData(null);
    setFailed(false);
    setVersion(n => n + 1);
  }

  useEffect(() => {
    let current = true;
    api.get<LookingBack>(LOOKING_BACK).then(response => {
      if (current) setData(response.data);
    }).catch(() => {
      if (current) setFailed(true);
    });
    return () => { current = false; };
  }, [version]);

  return { data, failed, refresh };
}

function History() {
  const { data, failed, refresh } = useHistory();
  const [manage, setManage] = useState(false);
  return (
    <main className={s.page}>
      <header className={s.row}>
        <div className={s.brand}>
          <span className={s.mark}><ReturnIcon /></span>
          <div>
            <h1>looking back</h1>
            <div className={s.privacy}><LockIcon />only you can see this</div>
          </div>
        </div>
        <span className={s.meta}>last 30 days</span>
      </header>
      <LearningNav current="/looking-back" />
      {!data && !failed && <p role="status">loading…</p>}
      {failed && (
        <div role="alert">
          couldn’t load that. <button onClick={refresh}>try again?</button>
        </div>
      )}
      {data && <HistoryLists data={data} />}
      <footer className={`${s.row} ${s.spread}`}>
        <span className={s.privacy}><LockIcon />this stays off your profile.</span>
        <button aria-expanded={manage} aria-controls={manage ? "history-settings" : undefined}
          onClick={() => setManage(!manage)}>manage history</button>
      </footer>
      {manage && <HistorySettings refresh={refresh} />}
    </main>
  );
}

function count(amount: number, noun: string) {
  return `${amount} ${noun}${amount === 1 ? "" : "s"}`;
}

function Summary({ data }: { data: LookingBack }) {
  return (
    <article className={`${s.tile} ${s.summary}`}>
      <div>
        <h2>came back to</h2>
        <p>{count(data.came_back.length, "post")}</p>
      </div>
      <div>
        <h2>from saved</h2>
        <p>{count(data.stuck.length, "save")}</p>
      </div>
      <div>
        <h2>settled</h2>
        <p>{count(data.settled.length, "call")}</p>
      </div>
    </article>
  );
}

function HistoryLists({ data }: { data: LookingBack }) {
  const { came_back, stuck, settled } = data;
  if (!came_back.length && !stuck.length && !settled.length) {
    return <p>nothing here yet. come back after you revisit a post or settle a call.</p>;
  }
  const hasSaves = came_back.length > 0 || stuck.length > 0;
  return (
    <>
      <Summary data={data} />
      <div className={hasSaves && settled.length ? `${s.columns} ${s.equal}` : undefined}>
        {hasSaves && (
          <div className={s.stack}>
            {came_back.length > 0 && (
              <article className={s.tile}>
                <h2>you came back to</h2>
                {came_back.map(({ post_id, excerpt, at }, index) => (
                  <div key={`${post_id}-${at}-${index}`} className={s.entry}>
                    <SavedDate at={at} />
                    <Link href={`/agora/${post_id}`}>
                      <span className="keep-case">{excerpt || "read the post"}</span>
                    </Link>
                  </div>
                ))}
                <Link href="/saved">open saved</Link>
              </article>
            )}
            {stuck.length > 0 && <Remembered items={stuck} />}
          </div>
        )}
        {settled.length > 0 && (
          <article className={s.tile}>
            <h2>calls you settled</h2>
            {settled.map(call => (
              <div key={call.id} className={s.entry}>
                {call.settled_at !== null && <SavedDate at={call.settled_at} />}
                <div>
                  <strong className="keep-case">{call.text}</strong>
                  {call.outcome && <p className={s.meta}>{outcomeLabels[call.outcome]}</p>}
                </div>
              </div>
            ))}
            <Link href="/calls">see your calls</Link>
          </article>
        )}
      </div>
    </>
  );
}

function Remembered({ items }: { items: LookingBack["stuck"] }) {
  return (
    <article className={s.tile}>
      <h2>from saved</h2>
      {items.map(({ post_id, at, question, excerpt }, index) => (
        <div key={`${post_id}-${at}-${index}`} className={s.entry}>
          <div>
            <strong className="keep-case">{question || excerpt}</strong>
            {question && <p className={`${s.meta} keep-case`}>{excerpt}</p>}
          </div>
        </div>
      ))}
    </article>
  );
}
