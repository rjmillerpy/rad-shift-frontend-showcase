"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";
import api from "@/lib/api";
import LearningNav from "@/components/feedMode/LearningNav";
import { SavedDate, ReturnIcon } from "@/components/feedMode/SavedDetails";
import s from "@/components/feedMode/learning.module.css";

type SaveItem = {
  post_id: number;
  excerpt: string;
  author_username: string;
  saved_at: number;
  coming_back: boolean;
  connects_to: { post_id: number; excerpt: string }[];
};
type Group = { topic: string; saves: SaveItem[] };
type Library = { topics: Group[]; other: SaveItem[] };
type Settings = { recall_on: boolean; record_activity: boolean };

export default function SavedPage() {
  const { token } = useAuth();
  return token ? <LibraryView key={token} /> : null;
}

function LibraryView() {
  const [groups, setGroups] = useState<Group[]>([]);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [query, setQuery] = useState("");
  const [recent, setRecent] = useState(false);
  const [pending, setPending] = useState<Set<number>>(new Set());
  const [errors, setErrors] = useState<Set<number>>(new Set());

  useEffect(() => {
    let current = true;
    api.get<Library>("/learning/library").then(({ data }) => {
      if (!current) return;
      setGroups([...data.topics, { topic: "everything else", saves: data.other }]);
      setState("ready");
    }).catch(() => {
      if (current) setState("error");
    });
    return () => { current = false; };
  }, []);

  async function toggle(item: SaveItem) {
    const id = item.post_id;
    if (pending.has(id)) return;
    setPending(prev => new Set(prev).add(id));
    setErrors(prev => without(prev, id));
    try {
      if (item.coming_back) await api.delete(`/learning/cards/${id}`);
      else await api.post("/learning/cards", { post_id: id });
      setGroups(prev => prev.map(group => ({
        ...group,
        saves: group.saves.map(save => save.post_id === id
          ? { ...save, coming_back: !item.coming_back }
          : save),
      })));
    } catch {
      setErrors(prev => new Set(prev).add(id));
    } finally {
      setPending(prev => without(prev, id));
    }
  }

  const term = query.trim().toLowerCase();
  const matches = groups.map(({ topic, saves }) => ({
    topic,
    saves: saves.filter(item =>
      [topic, item.author_username, item.excerpt].some(text => text.toLowerCase().includes(term)),
    ),
  })).filter(group => group.saves.length);
  const visible = recent && matches.length ? [{
    topic: "recent",
    saves: matches.flatMap(group => group.saves).sort((a, b) => b.saved_at - a.saved_at),
  }] : matches;

  return (
    <main className={s.page}>
      <header className={s.row}>
        <div>
          <h1>saved</h1>
          <div className={s.meta}>only you can see these</div>
        </div>
        <input type="search" className="keep-case" aria-label="find a saved post"
          placeholder="find a saved post" value={query} onChange={e => setQuery(e.target.value)} />
      </header>
      <LearningNav current="/saved" />
      <div className={s.row}>
        <button type="button" className={s.key} aria-pressed={!recent}
          onClick={() => setRecent(false)}>by topic</button>
        <button type="button" className={s.key} aria-pressed={recent}
          onClick={() => setRecent(true)}>recent</button>
      </div>
      <div className={s.columns}>
        <div>
          {state === "loading" && <p role="status">loading…</p>}
          {state === "error" && <p role="alert">couldn’t load saves.</p>}
          {state === "ready" && !visible.length && (
            <p>{groups.some(group => group.saves.length) ? "nothing found" : "nothing saved yet"}</p>
          )}
          {visible.map(({ topic, saves }, index) => (
            <section key={index}>
              <div className={s.row}>
                <h2 className="keep-case">{topic}</h2>
                <span className={s.meta}>{saves.length} {saves.length === 1 ? "save" : "saves"}</span>
              </div>
              {saves.map(item => (
                <article key={item.post_id} className={s.tile}>
                  <div className={s.meta}>
                    <span className="keep-case">{item.author_username}</span>
                    {" · "}<SavedDate at={item.saved_at} />
                  </div>
                  <Link className={s.excerpt} href={`/agora/${item.post_id}`}>
                    <span className="keep-case">{item.excerpt || "read the post"}</span>
                  </Link>
                  {item.connects_to.length > 0 && (
                    <div className={s.connections}>
                      <strong>connects to</strong>
                      {item.connects_to.map(other => (
                        <Link key={other.post_id} href={`/agora/${other.post_id}`}>
                          <span className="keep-case">{other.excerpt || "read the post"}</span>
                          <span aria-hidden="true">→</span>
                        </Link>
                      ))}
                    </div>
                  )}
                  <button type="button" aria-pressed={item.coming_back}
                    disabled={pending.has(item.post_id)} onClick={() => toggle(item)}>
                    <ReturnIcon />bring this back later
                    {item.coming_back && <span aria-hidden="true">✓</span>}
                  </button>
                  {errors.has(item.post_id) && <p role="alert">couldn’t change that. try again?</p>}
                </article>
              ))}
            </section>
          ))}
        </div>
        <FeedSettings />
      </div>
    </main>
  );
}

function without(ids: Set<number>, id: number) {
  const next = new Set(ids);
  next.delete(id);
  return next;
}

function FeedSettings() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    api.get<Settings>("/learning/settings").then(({ data }) => {
      if (current) setSettings(data);
    }).catch(() => {
      if (current) setFailed(true);
    });
    return () => { current = false; };
  }, []);

  async function change() {
    if (!settings || busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const { data } = await api.put<Settings>("/learning/settings", {
        ...settings,
        recall_on: !settings.recall_on,
      });
      setSettings(data);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <aside className={s.tile}>
      <h2 className={s.row}><ReturnIcon />in your feed</h2>
      <p id="feed-description">some saves can come back as a question.</p>
      {settings && (
        <button type="button" role="switch" aria-label="questions in your feed"
          aria-describedby="feed-description" aria-checked={settings.recall_on}
          className={s.key} disabled={busy} onClick={change}>
          <span className={s.track} aria-hidden="true" />
          {settings.recall_on ? "on" : "off"}
        </button>
      )}
      {failed && <p role="alert">{settings ? "couldn’t change that." : "couldn’t load settings."}</p>}
    </aside>
  );
}
