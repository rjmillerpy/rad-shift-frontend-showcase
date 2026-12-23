"use client";

import {
  useCallback, useEffect, useId, useMemo, useRef, useState,
  type FormEvent,
} from "react";
import {
  groupLearning, safeLink, stanceText,
  type Board as BoardData, type BoardString, type Edit,
  type Pin, type PinInput, type PinText, type Stance,
} from "./groupLearning";
import { useGroupLearning } from "./useGroupLearning";
import s from "./groupLearning.module.css";

type Props = {
  chatId: number;
  boardId: number;
  initial?: BoardData;
  onBack: () => void;
};

type Line = {
  id: number;
  stance: Stance;
  path: string;
};

function PinBody({ value }: Readonly<{ value: PinText }>) {
  const href = safeLink(value.link_url);
  return (
    <>
      <h3 className="keep-case">{value.title}</h3>
      {value.quote && <blockquote className="keep-case">{value.quote}</blockquote>}
      {href && (
        <a className={`${s.link} keep-case`} href={href} target="_blank"
          rel="noopener noreferrer">
          {value.link_label || href}
          <span aria-hidden="true"> ↗</span>
          <span className={s.sr}> opens in a new tab</span>
        </a>
      )}
      {value.note && <p className="keep-case">{value.note}</p>}
    </>
  );
}

function History({ chatId, boardId, pin }: Readonly<{
  chatId: number; boardId: number; pin: Pin;
}>) {
  const [edits, setEdits] = useState<Edit[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(false);

  async function load() {
    setLoading(true);
    setFailed(false);
    try {
      setEdits(await groupLearning(chatId).history(boardId, pin.id));
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }

  return (
    <details onToggle={(event) => {
      if (event.currentTarget.open && !loading) void load();
    }}>
      <summary>edits</summary>
      {loading && <p role="status">loading…</p>}
      {failed && <p role="alert">couldn’t load edits. <button type="button"
        onClick={() => void load()}>try again</button></p>}
      {!loading && !failed && edits?.length === 0 && <p>no edits yet.</p>}
      {!loading && !failed && edits?.map((edit, index) => (
        <div className={s.item} key={`${edit.at}-${index}`}>
          <small>before <span className="keep-case">{edit.by}</span> edited ·{" "}
            <time dateTime={new Date(edit.at * 1000).toISOString()}>
              {new Date(edit.at * 1000).toLocaleString().toLowerCase()}
            </time>
          </small>
          <PinBody value={edit.before} />
        </div>
      ))}
    </details>
  );
}

function PinForm({ pin, busy, save, cancel }: Readonly<{
  pin?: Pin; busy: boolean; save: (input: PinInput) => void; cancel: () => void;
}>) {
  const [kind, setKind] = useState<Pin["kind"]>(pin?.kind ?? "claim");

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const read = (key: string) => String(fields.get(key) ?? "").trim();
    const title = read("title");
    const link_url = read("link_url");
    if (!title || (link_url && !safeLink(link_url))) return;
    const input: PinInput = { kind, title };
    for (const key of ["quote", "note", "link_url", "link_label"] as const) {
      if (kind === "claim" && (key === "link_url" || key === "link_label")) continue;
      const value = key === "link_label" && !link_url ? "" : read(key);
      if (value || pin?.[key]) input[key] = value;
    }
    save(input);
  }

  return (
    <form className={`${s.form} ${s.tile}`} onSubmit={submit}
      aria-label={pin ? "edit pin" : "pin something"}>
      {!pin && <label>what’s this?
        <select value={kind} onChange={(event) => setKind(event.target.value as Pin["kind"])}>
          <option value="claim">claim</option>
          <option value="source">source</option>
        </select>
      </label>}
      <label>title<input className="keep-case" name="title" required pattern=".*\S.*"
        maxLength={120} defaultValue={pin?.title} /></label>
      <label>quote, if you want<textarea className="keep-case" name="quote"
        maxLength={300} defaultValue={pin?.quote ?? ""} /></label>
      {kind === "source" && <>
        <label>link, if you want<input className="keep-case" name="link_url" type="url"
          pattern="https?://.+" maxLength={500} title="use http:// or https://"
          defaultValue={pin?.link_url ?? ""} /></label>
        <label>link text<input className="keep-case" name="link_label" maxLength={80}
          defaultValue={pin?.link_label ?? ""} /></label>
      </>}
      <label>note, if you want<textarea className="keep-case" name="note"
        maxLength={200} defaultValue={pin?.note ?? ""} /></label>
      <div className={s.row}>
        <button disabled={busy} className={s.primary}>{pin ? "save changes" : "pin it"}</button>
        <button type="button" onClick={cancel}>cancel</button>
      </div>
    </form>
  );
}

export default function Board({ chatId, boardId, initial, onBack }: Readonly<Props>) {
  const api = useMemo(() => groupLearning(chatId), [chatId]);
  const seed = useRef(initial);
  const load = useCallback(async () => {
    if (seed.current) {
      const board = seed.current;
      seed.current = undefined;
      return board;
    }
    return api.getBoard(boardId);
  }, [api, boardId]);
  const { data, busy, error, notice, refresh, change } = useGroupLearning(load);
  const [list, setList] = useState(false);
  const [editor, setEditor] = useState<Pin | "new" | null>(null);
  const [renaming, setRenaming] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [more, setMore] = useState<number | null>(null);
  const [removing, setRemoving] = useState<number | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const canvas = useRef<HTMLDivElement>(null);
  const editorBox = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const formId = useId();
  const claims = data?.pins.filter((pin) => pin.kind === "claim") ?? [];
  const sources = data?.pins.filter((pin) => pin.kind === "source") ?? [];
  const simpleBoard = !list && claims.length === 1 && sources.length <= 2;

  useEffect(() => {
    if (editor) editorBox.current?.querySelector<HTMLElement>("select, input")?.focus();
  }, [editor]);

  useEffect(() => {
    const surface = canvas.current;
    if (!surface || !data || list) return;
    function draw() {
      if (!surface || !data) return;
      const bounds = surface.getBoundingClientRect();
      const next: Line[] = [];
      for (const string of data.strings) {
        const from = surface.querySelector<HTMLElement>(`[data-pin="${string.claim_id}"]`);
        const to = surface.querySelector<HTMLElement>(`[data-pin="${string.source_id}"]`);
        if (!from || !to) continue;
        const a = from.getBoundingClientRect();
        const b = to.getBoundingClientRect();
        const x1 = a.left + a.width / 2 - bounds.left;
        const x2 = b.left + b.width / 2 - bounds.left;
        const y1 = a.bottom - bounds.top;
        const y2 = b.top - bounds.top;
        const end = simpleBoard ? y2 - 36 : y2;
        const middle = (y1 + end) / 2;
        next.push({ id: string.id, stance: string.stance,
          path: `M${x1} ${y1} C${x1} ${middle},${x2} ${middle},${x2} ${end} L${x2} ${y2}` });
      }
      setLines(next);
    }
    draw();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(draw) : null;
    observer?.observe(surface);
    surface.querySelectorAll("[data-pin]").forEach((node) => observer?.observe(node));
    window.addEventListener("resize", draw);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", draw);
    };
  }, [data, list, simpleBoard]);

  function closeEditor() {
    setEditor(null);
    heading.current?.focus();
  }

  function savePin(input: PinInput) {
    void change(async () => {
      if (editor && editor !== "new") await api.editPin(boardId, editor.id, input);
      else await api.addPin(boardId, input);
    }, editor === "new" ? "pinned." : "changes saved.", closeEditor);
  }

  function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const note = String(fields.get("note") ?? "").trim();
    void change(async () => {
      await api.connect(boardId, {
        source_id: Number(fields.get("source")),
        claim_id: Number(fields.get("claim")),
        stance: fields.get("stance") as Stance,
        ...(note && { note }),
      });
    }, "connected.", () => setConnecting(false));
  }

  function relation(string: BoardString) {
    const claim = claims.find((item) => item.id === string.claim_id);
    return (
      <div key={string.id} className={`${s.relation} ${s[string.stance]}`}>
        <strong>{stanceText[string.stance]}</strong>
        <span className={`${s.claimTitle} keep-case`}>{claim?.title}</span>
        <small>connected by <span className="keep-case">{string.by}</span></small>
        {string.note && <span className="keep-case">{string.note}</span>}
      </div>
    );
  }

  function card(pin: Pin) {
    const strings = data?.strings.filter((item) => item.source_id === pin.id) ?? [];
    const expanded = more === pin.id;
    const actionsId = `${formId}-actions-${pin.id}`;
    function closeActions() {
      setMore(null);
      setRemoving(null);
      document.getElementById(`${actionsId}-toggle`)?.focus();
    }
    return (
      <article key={pin.id} aria-label={pin.title} data-pin={pin.id}
        className={`${s.pin} ${s[pin.kind]} ${simpleBoard && strings.length === 1 ? s.linked : ""}`}>
        <small>
          {pin.kind} ·{" "}
          <span className={s.attribution}>
            pinned by <span className="keep-case">{pin.by}</span>
          </span>
          {pin.edited && " · edited"}
        </small>
        <PinBody value={pin} />
        {strings.map(relation)}
        <div onKeyDown={(event) => {
          if (expanded && event.key === "Escape") {
            event.preventDefault();
            closeActions();
          }
        }}>
          <button type="button" className={s.more} id={`${actionsId}-toggle`}
            aria-label={`more for ${pin.title}`} aria-expanded={expanded}
            aria-controls={actionsId} onClick={() => {
              setRemoving(null);
              setMore(expanded ? null : pin.id);
            }}>
            <span aria-hidden="true">•••</span>
          </button>
          <div id={actionsId} hidden={!expanded} className={s.actions}>
            {expanded && <>
              <div className={s.row}>
                <button type="button" onClick={() => {
                  setMore(null);
                  setRemoving(null);
                  setEditor(pin);
                }}>edit</button>
                <button type="button" aria-expanded={removing === pin.id}
                  onClick={() => setRemoving(removing === pin.id ? null : pin.id)}>remove</button>
              </div>
              {removing === pin.id && <div className={s.item}>
                <p>remove this pin and its connections?</p>
                <div className={s.row}>
                  <button type="button" disabled={busy} onClick={() => void change(
                    () => api.removePin(boardId, pin.id), "pin removed.", () => {
                      setRemoving(null);
                      setMore(null);
                      if (editor !== "new" && editor?.id === pin.id) closeEditor();
                      else heading.current?.focus();
                    })}>yes, remove it</button>
                  <button type="button" onClick={closeActions}>cancel</button>
                </div>
              </div>}
              {strings.map((string) => {
                const title = claims.find((item) => item.id === string.claim_id)?.title ?? "claim";
                return (
                  <button key={string.id} type="button" disabled={busy}
                    aria-label={`disconnect from ${title}`}
                    onClick={() => void change(() => api.disconnect(boardId, string.id),
                      "disconnected.", closeActions)}>
                    disconnect{strings.length > 1 && <span className="keep-case"> from {title}</span>}
                  </button>
                );
              })}
              <History chatId={chatId} boardId={boardId} pin={pin} />
            </>}
          </div>
        </div>
      </article>
    );
  }

  return (
    <section aria-label="shared board" className={s.board}>
      <header className={s.boardHeader}>
        <button type="button" className={s.back} onClick={onBack}>← all boards</button>
        {data && <>
          <div className={s.question}>
            <h2 ref={heading} tabIndex={-1} className="keep-case">{data.question}</h2>
            <div className={s.boardMeta}>
              <small>shared board · started by <span className="keep-case">{data.created_by}</span></small>
              <small role="status">{busy ? "loading…" : notice}</small>
            </div>
          </div>
          <button type="button" className={s.rename} aria-expanded={renaming}
            onClick={() => setRenaming(!renaming)}>edit question</button>
          <button type="button" className={s.primary} onClick={() => setEditor("new")}>
            <span aria-hidden="true">＋ </span>pin something
          </button>
        </>}
      </header>
      {error && <p role="alert">{error} <button type="button" disabled={busy}
        onClick={() => void refresh()}>reload</button></p>}
      {!data && <div role="status">{busy ? "loading…" : notice}</div>}
      {data && <>
        {renaming && <form className={s.form} onSubmit={(event) => {
          event.preventDefault();
          const question = String(new FormData(event.currentTarget).get("question")).trim();
          if (question) void change(() => api.renameBoard(boardId, question),
            "question saved.", () => setRenaming(false));
        }}>
          <label>question<input className="keep-case" name="question" required pattern=".*\S.*"
            defaultValue={data.question} maxLength={120} /></label>
          <button disabled={busy}>save question</button>
        </form>}
        {editor && <div ref={editorBox}>
          <PinForm key={editor === "new" ? "new" : editor.id} busy={busy}
            pin={editor === "new" ? undefined : editor} save={savePin} cancel={closeEditor} />
        </div>}
        <div className={s.spread}>
          <div className={s.legend}>
            <span className={s.backs}>this backs it</span>
            <span className={s.cuts}>this cuts against it</span>
          </div>
          <button type="button" onClick={() => setList(!list)}>{list ? "board view" : "list view"}</button>
        </div>
        {data.pins.length === 0 && <p>nothing pinned yet.</p>}
        {data.pins.length > 0 && <div ref={canvas} className={list ? s.list : s.cork}>
          {!list && <svg className={s.strings} aria-hidden="true">
            {lines.map((line) => <path key={line.id} d={line.path} className={s[line.stance]} />)}
          </svg>}
          {claims.length > 0 && <div className={s.pinRow}>{claims.map(card)}</div>}
          {sources.length > 0 && <div className={s.pinRow}>{sources.map(card)}</div>}
        </div>}
        <div className={s.spread}>
          <button type="button" aria-expanded={connecting} aria-controls={formId}
            onClick={() => setConnecting(!connecting)}>connect a source</button>
          <small>anyone in the group can pin or connect.</small>
        </div>
        <div id={formId} hidden={!connecting}>
          {(!claims.length || !sources.length) ? <p>pin a claim and a source first.</p> :
            <form className={`${s.form} ${s.week}`} onSubmit={connect}>
              <label>source<select name="source" required defaultValue="">
                <option value="" disabled>pick a source</option>
                {sources.map((pin) => <option className="keep-case" key={pin.id} value={pin.id}>{pin.title}</option>)}
              </select></label>
              <label>claim<select name="claim" required defaultValue="">
                <option value="" disabled>pick a claim</option>
                {claims.map((pin) => <option className="keep-case" key={pin.id} value={pin.id}>{pin.title}</option>)}
              </select></label>
              <fieldset>
                <legend>how does it fit this claim?</legend>
                {(["backs", "cuts"] as const).map((stance) => (
                  <label key={stance} className={s.choice}>
                    <input type="radio" name="stance" value={stance} required />{stanceText[stance]}
                  </label>
                ))}
              </fieldset>
              <label>note, if you want<input name="note" className="keep-case" maxLength={120} /></label>
              <small>already connected? this updates it.</small>
              <div className={s.row}>
                <button disabled={busy} className={s.primary}>connect</button>
                <button type="button" onClick={() => setConnecting(false)}>cancel</button>
              </div>
            </form>}
        </div>
      </>}
    </section>
  );
}
