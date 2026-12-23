"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Frame } from "@/components/softtouch/Frame";
import { useAuth } from "@/hooks/useAuth";
import PickCard from "@/components/learning/PickCard";
import {
  getPastPicks,
  setLiked,
  type PastDay,
  type Pick,
} from "@/components/learning/picks";
import s from "@/components/learning/picks.module.css";

function dateLabel(day: string) {
  return new Date(`${day}T12:00:00`).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function History() {
  const [days, setDays] = useState<PastDay[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [likeError, setLikeError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    async function load() {
      await Promise.resolve();
      if (!active) return;
      try {
        const data = await getPastPicks();
        if (active) setDays(data);
      } catch {
        if (active) setFailed(true);
      }
    }
    void load();
    return () => { active = false; };
  }, [attempt]);

  async function like(item: Pick) {
    if (busy) return;
    setBusy(true);
    setLikeError(false);
    try {
      const saved = await setLiked(item.id, !item.liked);
      setDays(current => current && current.map(day =>
        day[item.kind].id === item.id
          ? { ...day, [item.kind]: saved }
          : day,
      ));
    } catch {
      setLikeError(true);
    } finally {
      setBusy(false);
    }
  }

  if (failed) {
    return (
      <div role="alert">
        <p>couldn’t load your picks.</p>
        <button type="button" onClick={() => {
          setFailed(false);
          setAttempt(n => n + 1);
        }}>try again</button>
      </div>
    );
  }
  if (!days) return <p role="status">loading…</p>;
  if (!days.length) return <p>nothing here yet.</p>;

  return (
    <>
      {likeError && <p role="alert">couldn’t save that. try again?</p>}
      {days.map(day => (
        <section key={day.day} className={s.day}>
          <h2><time dateTime={day.day}>{dateLabel(day.day)}</time></h2>
          <div className={s.grid}>
            <PickCard item={day.puzzle} onLike={like} busy={busy} past />
            <PickCard item={day.story} onLike={like} busy={busy} past />
          </div>
        </section>
      ))}
    </>
  );
}

export default function PastPicksPage() {
  const { token } = useAuth();
  return (
    <main className="rs-chooser">
      <Frame className="rs-console">
        <div className={s.picks}>
          <div className={s.bar}>
            <h1>past picks</h1>
            <Link href="/">home</Link>
          </div>
          {token ? <History key={token} /> : (
            <Link href="/login?redirect=%2Fpicks%2Fpast">log in to see your picks</Link>
          )}
        </div>
      </Frame>
    </main>
  );
}
