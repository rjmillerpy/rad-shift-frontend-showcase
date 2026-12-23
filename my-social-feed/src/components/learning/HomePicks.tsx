"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import PickCard from "./PickCard";
import {
  clearLikes,
  getPicks,
  localDay,
  setLiked,
  setPickSettings,
  type DailyPicks,
  type Pick,
} from "./picks";
import s from "./picks.module.css";

const kinds = ["puzzle", "story"] as const;
const initialSkips = { puzzle: 0, story: 0 };

export default function HomePicks() {
  const [pair, setPair] = useState<DailyPicks | null>(null);
  const [skips, setSkips] = useState(initialSkips);
  const [settings, setSettings] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [day] = useState(() => localDay());
  const settingsId = useId();
  const headingId = useId();
  const reset = useRef<HTMLButtonElement>(null);
  const cancel = useRef<HTMLButtonElement>(null);
  const pending = useRef(false);

  useEffect(() => {
    let active = true;
    async function load() {
      await Promise.resolve();
      if (!active) return;
      try {
        const data = await getPicks(day);
        if (active) setPair(data);
      } catch {
        // An unavailable or signed-out session leaves home unchanged.
      }
    }
    void load();
    return () => { active = false; };
  }, [day]);

  useEffect(() => {
    if (confirm) cancel.current?.focus();
  }, [confirm]);

  async function run(action: () => Promise<void>): Promise<boolean> {
    if (pending.current) return false;
    pending.current = true;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
      return true;
    } catch {
      setError("couldn’t do that. try again?");
      return false;
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  async function like(item: Pick) {
    await run(async () => {
      const next = await setLiked(item.id, !item.liked);
      setPair(current => current && { ...current, [item.kind]: next });
    });
  }

  function skip(kind: Pick["kind"]) {
    return run(async () => {
      const next = skips[kind] + 1;
      const data = await getPicks(day, next);
      setPair(current => current && { ...current, [kind]: data[kind] });
      setSkips(current => ({ ...current, [kind]: next }));
      setNotice(data[kind].title);
    });
  }

  async function refresh(personal: boolean, fresh: boolean) {
    setPair(current => current && ({
      personal,
      puzzle: {
        ...current.puzzle,
        why: null,
        liked: fresh ? false : current.puzzle.liked,
      },
      story: {
        ...current.story,
        why: null,
        liked: fresh ? false : current.story.liked,
      },
    }));
    try {
      const data = await getPicks(day);
      setPair(data);
      setSkips(initialSkips);
    } catch {
      setError("saved. couldn’t load new picks yet.");
    }
  }

  function closeConfirm() {
    setConfirm(false);
    reset.current?.focus();
  }

  if (!pair) return null;

  return (
    <section className={s.picks} aria-labelledby={headingId}>
      <div className={s.bar}>
        <h2 id={headingId}>might be your thing</h2>
        <Link href="/picks/past">
          past picks
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none"
            stroke="currentColor" strokeWidth="2" strokeLinecap="round"
            strokeLinejoin="round" aria-hidden="true" focusable="false">
            <path d="m9 6 6 6-6 6" />
          </svg>
        </Link>
      </div>
      <div className={s.grid}>
        {kinds.map(kind => (
          <PickCard key={kind} item={pair[kind]} busy={busy} onLike={like}
            onSkip={skips[kind] < 5 ? () => skip(kind) : undefined} />
        ))}
      </div>
      <div className={s.bar}>
        <p className={s.note}>your first two picks stay here.</p>
        <button type="button" className={s.key} aria-expanded={settings}
          aria-controls={settingsId} onClick={() => {
            setSettings(!settings);
            setConfirm(false);
          }}>
          <span aria-hidden="true">⚙</span> pick settings
        </button>
      </div>
      <div id={settingsId} hidden={!settings}>
        <div className={s.settings}>
          <label>
            <input type="checkbox" checked={pair.personal} disabled={busy}
              onChange={event => {
                const checked = event.currentTarget.checked;
                void run(async () => {
                  const saved = await setPickSettings(checked);
                  await refresh(saved.personal, false);
                });
              }} />
            personal picks
          </label>
          <p>use just my likes to pick these.</p>
          <button type="button" ref={reset} disabled={busy}
            aria-expanded={confirm} onClick={() => setConfirm(true)}>
            start fresh
          </button>
          {confirm && (
            <div role="group" aria-label="forget all your pick likes?"
              onKeyDown={event => {
                if (event.key === "Escape" && !busy) closeConfirm();
              }}>
              <p>forget all your pick likes? past picks stay.</p>
              <div className={s.actions}>
                <button type="button" ref={cancel} disabled={busy}
                  onClick={closeConfirm}>keep them</button>
                <button type="button" className={s.key} disabled={busy}
                  onClick={() => void run(async () => {
                    await clearLikes();
                    setConfirm(false);
                    setNotice("all fresh.");
                    await refresh(pair.personal, true);
                  })}>forget my likes</button>
              </div>
            </div>
          )}
        </div>
      </div>
      <div role="status" className="keep-case">{notice}</div>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
