"use client";

import { useMemo, useState, type FormEvent } from "react";
import Board from "./Board";
import { groupLearning, type Board as BoardData } from "./groupLearning";
import { useGroupLearning } from "./useGroupLearning";
import s from "./groupLearning.module.css";

export default function BoardList({ chatId }: Readonly<{ chatId: number }>) {
  const api = useMemo(() => groupLearning(chatId), [chatId]);
  const { data, busy, error, refresh, change } = useGroupLearning(api.getBoards);
  const [selected, setSelected] = useState<number | null>(null);
  const [created, setCreated] = useState<BoardData | null>(null);
  const [adding, setAdding] = useState(false);

  function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const question = String(new FormData(event.currentTarget).get("question")).trim();
    if (!question) return;
    void change(async () => {
      const board = await api.createBoard(question);
      setCreated(board);
      setSelected(board.id);
      setAdding(false);
      return data ?? [];
    }, "board added.");
  }

  if (selected !== null) {
    return (
      <Board key={selected} chatId={chatId} boardId={selected}
        initial={created?.id === selected ? created : undefined}
        onBack={() => {
          setSelected(null);
          setCreated(null);
          void refresh();
        }} />
    );
  }

  return (
    <section aria-label="boards">
      <div className={s.spread}>
        <h2>boards</h2>
        <button type="button" className={s.primary} aria-expanded={adding}
          onClick={() => setAdding(!adding)}>new board</button>
      </div>
      {adding && (
        <form className={`${s.tile} ${s.form}`} onSubmit={create}>
          <label>what’s the question?
            <input name="question" className="keep-case" required pattern=".*\S.*" maxLength={120} />
          </label>
          <div className={s.row}>
            <button disabled={busy} className={s.primary}>make board</button>
            <button type="button" onClick={() => setAdding(false)}>cancel</button>
          </div>
        </form>
      )}
      {busy && <p role="status">loading…</p>}
      {error && <p role="alert">{error} <button type="button"
        onClick={() => void refresh()}>reload</button></p>}
      {data?.length === 0 && !busy && <p>no boards yet. got a question?</p>}
      <ul className={s.boards}>
        {data?.map((board) => (
          <li key={board.id}>
            <button type="button" onClick={() => setSelected(board.id)}>
              <span className="keep-case">{board.question}</span>
              <small>{board.pins} {board.pins === 1 ? "pin" : "pins"}</small>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
