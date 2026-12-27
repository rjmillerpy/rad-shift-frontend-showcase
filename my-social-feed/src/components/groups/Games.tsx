"use client";

import { useEffect, useRef, useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import { when } from "@/lib/dates";
import type { Chat, Game, GameInvitations } from "@/types/group";
import s from "@/components/learning/groupLearning.module.css";
import layout from "./chatLayout.module.css";

const validWord = (word: string) => /^[a-zA-Z]{4}$/.test(word);

function turn(game: Game) {
  if (game.status === "ended") return game.ended_by ? `ended by ${game.ended_by}` : "game ended";
  return game.my_turn ? "your turn" : `${game.turn}’s turn`;
}

function Letters({ word, previous }: Readonly<{ word: string; previous?: string }>) {
  const changed = previous ? [...word].flatMap((letter, i) =>
    letter !== previous[i] ? [i + 1] : []) : [];
  return <div className={layout.letters} role="img"
    aria-label={word + (changed.length ? ` · changed positions ${changed.join(", ")}` : "")}>
    {[...word].map((letter, i) => <span key={i} aria-hidden="true"
      className={`surface ${layout.letter}`} data-role="button">
      {previous && letter !== previous[i] ? <u>{letter}</u> : letter}
    </span>)}
  </div>;
}

type StartProps = {
  chat: Chat;
  onBack: () => void;
  onAsked: (partner: string) => void;
};

export function StartGame({ chat, onBack, onAsked }: Readonly<StartProps>) {
  const partners = chat.members.filter((m) => m.username !== chat.my_username);
  const [partner, setPartner] = useState(partners[0]?.username ?? "");
  const [word, setWord] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const ready = validWord(word) && partners.some((m) => m.username === partner);
  useEffect(() => { heading.current?.focus(); }, []);

  async function ask() {
    if (!ready || busy) return;
    setBusy(true);
    setError("");
    try {
      await api.post(`/groups/${chat.id}/games`, { partner, word: word.toLowerCase() });
      onAsked(partner);
    } catch (e) {
      setError(errorDetail(e, "couldn’t send the invitation.").toLowerCase());
    } finally {
      setBusy(false);
    }
  }

  return <form aria-label="start a game" className={`surface ${s.tile} ${s.form} ${layout.thread} ${layout.sharedPanel}`}
    data-role="panel" onSubmit={(e) => { e.preventDefault(); void ask(); }}
    onKeyDown={(e) => {
      if (e.key === "Escape" && !busy) { e.preventDefault(); onBack(); }
    }}>
    <div className={s.spread}>
      <h2 ref={heading} tabIndex={-1}>start a game</h2>
      <button type="button" className={s.back} disabled={busy} onClick={onBack}>← back to {chat.name}</button>
    </div>
    <h3>one letter over</h3>
    <small>two people · take turns</small>
    <p>change one letter at a time. make a new word each time.</p>
    <div className={s.row}>
      <Letters word="lamb" /><span aria-hidden="true">→</span>
      <Letters word="limb" previous="lamb" />
    </div>
    <p>no clock. pick it up whenever.</p>
    {partners.length ? <>
      <label>play with<select disabled={busy} value={partner} onChange={(e) => setPartner(e.target.value)}>
        {partners.map((m) => <option key={m.username} value={m.username}>{m.username}</option>)}
      </select></label>
      <label>first word<input required maxLength={4} pattern="[a-zA-Z]{4}" autoCapitalize="none"
        spellCheck={false} disabled={busy} value={word} onChange={(e) => setWord(e.target.value)} /></label>
      <small>four letters, a–z. the game appears in chat if they join.</small>
      <button className={s.primary} disabled={!ready || busy}>ask {partner} to play</button>
    </> : <p>there’s nobody else to play with yet.</p>}
    <button type="button" disabled={busy} onClick={onBack}>cancel</button>
    {error && <p role="alert">{error}</p>}
  </form>;
}

type InvitationProps = {
  chatId: number;
  revision: number;
  onChanged: () => void;
};

export function GameRequests({ chatId, revision, onChanged }: Readonly<InvitationProps>) {
  const [requests, setRequests] = useState<GameInvitations["asked_me"]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const base = `/groups/${chatId}/games`;
  const generation = useRef(0);

  useEffect(() => {
    const request = ++generation.current;
    async function load() {
      try {
        const { data } = await api.get<GameInvitations>(base);
        if (request === generation.current) {
          setRequests(data.asked_me);
          setError("");
        }
      } catch (e) {
        if (request === generation.current) setError(errorDetail(e, "couldn’t load game invitations.").toLowerCase());
      }
    }
    void load();
    return () => { generation.current++; };
  }, [base, revision, attempt]);

  async function answer(id: number, action: "accept" | "decline") {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await api.post(`${base}/${id}/${action}`);
      generation.current++;
      setRequests((old) => old.filter((r) => r.id !== id));
      if (action === "accept") onChanged();
    } catch (e) {
      setError(errorDetail(e, "couldn’t answer this invitation.").toLowerCase());
    } finally {
      setBusy(false);
    }
  }

  if (!requests.length && !error) return null;
  return <section aria-label="game invitations" className={s.form}>
    {requests.map((r) => <div key={r.id} className={`surface ${s.item}`} data-role="panel">
      <p>{r.by} asked you to play one letter over · {r.word}</p>
      <div className={s.row} role="group" aria-label={`invitation from ${r.by}`}>
        <button type="button" disabled={busy} onClick={() => void answer(r.id, "accept")}>accept</button>
        <button type="button" disabled={busy} onClick={() => void answer(r.id, "decline")}>not now</button>
      </div>
    </div>)}
    {error && <p role="alert">{error} <button type="button"
      onClick={() => setAttempt((n) => n + 1)}>try again</button></p>}
  </section>;
}

type CardProps = {
  game: Game;
  mine: boolean;
  onOpen?: (button: HTMLButtonElement) => void;
};

export function GameCard({ game, mine, onOpen }: Readonly<CardProps>) {
  return <article className={`surface ${s.tile} ${layout.toolCard} ${layout.gameCard}`}
    data-role="panel" data-mine={mine}>
    <small>word game</small>
    <h3>one letter over</h3>
    <Letters word={game.word} />
    <p>change one letter to make a new word.</p>
    <small>{game.players.join(" and ")} · <span aria-live="polite">{turn(game)}</span></small>
    {onOpen && <div><button type="button"
      onClick={(e) => onOpen(e.currentTarget)}>open game</button></div>}
  </article>;
}

type PanelProps = {
  chat: Chat;
  game: Game;
  readOnly?: boolean;
  onBack: () => void;
  onUpdate: (game: Game) => void;
};

export function GamePanel({ chat, game, readOnly, onBack, onUpdate }: Readonly<PanelProps>) {
  const [word, setWord] = useState("");
  const [ending, setEnding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const endButton = useRef<HTMLButtonElement>(null);
  const candidate = word.toLowerCase();
  const changed = [...candidate].filter((letter, i) => letter !== game.word.toLowerCase()[i]).length;
  const valid = validWord(word) && changed === 1;
  const playing = !readOnly && game.status === "on" && game.players.includes(chat.my_username);
  const base = `/groups/${chat.id}/games/${game.id}`;
  useEffect(() => { heading.current?.focus(); }, [game.id]);

  function cancelEnd() {
    setEnding(false);
    endButton.current?.focus();
  }

  async function play(body: { word: string } | { pass: true } | null) {
    if (busy || !playing || (body && !game.my_turn)) return;
    setBusy(true);
    setError("");
    try {
      const { data } = body
        ? await api.post<Game>(`${base}/move`, body)
        : await api.post<Game>(`${base}/end`);
      setWord("");
      setEnding(false);
      onUpdate(data);
      heading.current?.focus();
    } catch (e) {
      setError(errorDetail(e, "couldn’t update the game.").toLowerCase());
    } finally {
      setBusy(false);
    }
  }

  return <section aria-label="one letter over" data-role="panel"
    className={`surface ${s.tile} ${s.form} ${layout.thread} ${layout.sharedPanel}`}
    onKeyDown={(e) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      e.preventDefault();
      if (ending) cancelEnd();
      else onBack();
    }}>
    <div className={s.spread}>
      <small>{game.players.join(" and ")}</small>
      <button type="button" className={s.back} onClick={onBack}>← back to {chat.name}</button>
    </div>
    <h2 ref={heading} tabIndex={-1}>one letter over</h2>
    <p aria-live="polite" aria-atomic="true">{turn(game)}</p>
    <Letters word={game.word} />
    {game.moves.length > 0 && <details>
      <summary>previous moves</summary>
      <ol>{game.moves.map((move, i) => <li key={i}>
        {move.by} · {move.word ?? "passed"} · {when(move.at)}
      </li>)}</ol>
    </details>}
    {playing && game.my_turn && <form className={s.form}
      onSubmit={(e) => { e.preventDefault(); if (valid) void play({ word: candidate }); }}>
      <label>change one letter<input required maxLength={4} pattern="[a-zA-Z]{4}"
        autoCapitalize="none" spellCheck={false} disabled={busy} value={word}
        onChange={(e) => setWord(e.target.value)} /></label>
      {word && <Letters word={candidate} previous={game.word.toLowerCase()} />}
      {word && !valid && <small>use four letters a–z and change exactly one.</small>}
      <div className={s.row}>
        <button className={s.primary} disabled={busy || !valid}>play word</button>
        <button type="button" disabled={busy} onClick={() => void play({ pass: true })}>pass</button>
      </div>
      <small>take as long as you like.</small>
    </form>}
    {playing && <>
      <button ref={endButton} type="button" disabled={busy} aria-expanded={ending}
        onClick={() => setEnding(!ending)}>end game</button>
      {ending && <div role="group" aria-label="confirm end game">
        <p>end this game for both players?</p>
        <div className={s.row}>
          <button type="button" disabled={busy} onClick={() => void play(null)}>confirm end</button>
          <button type="button" disabled={busy} onClick={cancelEnd}>cancel</button>
        </div>
      </div>}
    </>}
    {error && <p role="alert">{error}</p>}
  </section>;
}
