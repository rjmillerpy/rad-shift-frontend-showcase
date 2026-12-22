"use client";

import {
  createContext,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import api from "@/lib/api";
import { useReadingSettings } from "@/hooks/useReadingSettings";
import {
  REACTION_LABELS,
  type PostReaction,
  type ReactionCounts,
  type ReactionKind,
  type ReactionResult,
} from "@/types/post";
import styles from "./ResponseBar.module.css";

const KINDS = Object.keys(REACTION_LABELS) as ReactionKind[];
const NOTE_LIMIT = 140;
const SHOW_REMAINING_AT = 20;

type Disclosure = "react" | "save" | "more";

export const ReactionNotesContext = createContext(false);

export type ResponseBarProps = {
  postId: number;
  isMe?: boolean;
  signedIn?: boolean;
  reactions?: ReactionCounts;
  myReaction?: ReactionKind | null;
  savedByMe?: boolean;
  onToggleSave: (postId: number) => boolean | Promise<boolean>;
  onSaveForLater?: (postId: number) => void;
  saveForLater?: (postId: number) => Promise<void>;
  onReactionChange?: (result: ReactionResult) => void;
  onReply?: (postId: number) => void;
  replyHref?: string;
  replyExpanded?: boolean;
  replyCount?: number;
  saveCount?: number;
  replyTestId?: string;
  saveTestId?: string;
  reactTestId?: string;
  hideSave?: boolean;
  hideCounts?: boolean;
  showNotes?: boolean;
  busy?: boolean;
  more?: ReactNode;
  linkTarget?: "_blank" | "_self";
  saveTitle?: string;
};

function signIn() {
  window.location.assign("/login");
}

function ReactionNotes({
  postId,
  revision,
}: {
  postId: number;
  revision: number;
}) {
  const [notes, setNotes] = useState<PostReaction[]>([]);
  const [failed, setFailed] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    let current = true;

    async function load() {
      try {
        const { data } = await api.get<{ reactions: PostReaction[] }>(
          `/posts/${postId}/reactions`,
        );

        if (!current) return;

        setNotes(
          data.reactions.filter(
            (item) =>
              Boolean(item.note?.trim()) &&
              Object.prototype.hasOwnProperty.call(REACTION_LABELS, item.kind),
          ),
        );
        setFailed(false);
      } catch {
        if (current) setFailed(true);
      }
    }

    void load();

    return () => {
      current = false;
    };
  }, [postId, revision, retry]);

  return (
    <>
      {notes.length > 0 && (
        <ul className={styles.notes} aria-label="reaction notes">
          {notes.map((item) => (
            <li key={`${item.username}-${item.created_at}-${item.kind}`}>
              <Link
                className="keep-case"
                href={`/profile/${encodeURIComponent(item.username)}`}
              >
                {item.username}
              </Link>
              <span className={styles.muted}>
                {" · "}{REACTION_LABELS[item.kind]}
              </span>
              <p className="keep-case">{item.note}</p>
            </li>
          ))}
        </ul>
      )}

      {failed && (
        <div className={styles.muted}>
          couldn’t load notes.
          <button
            type="button"
            className={styles.plain}
            onClick={() => setRetry((value) => value + 1)}
          >
            try again
          </button>
        </div>
      )}
    </>
  );
}

function Bookmark({ later = false }: { later?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      {later ? (
        <>
          <path d="M6 4Q6 3 7 3H17Q18 3 18 4V11M6 4V21L11 17" />
          <path d="M13 16H21M17 12V20" />
        </>
      ) : (
        <path d="M6 4Q6 3 7 3H17Q18 3 18 4V21L12 17L6 21Z" />
      )}
    </svg>
  );
}

export default function ResponseBar(props: ResponseBarProps) {
  return <ResponseBarInstance key={props.postId} {...props} />;
}

function ResponseBarInstance({
  postId,
  isMe,
  signedIn,
  reactions,
  myReaction,
  savedByMe,
  onToggleSave,
  onSaveForLater,
  saveForLater,
  onReactionChange,
  onReply,
  replyHref,
  replyExpanded,
  replyCount,
  saveCount,
  replyTestId,
  saveTestId,
  reactTestId,
  hideSave,
  hideCounts,
  showNotes,
  busy = false,
  more,
  linkTarget,
  saveTitle,
}: ResponseBarProps) {
  const { readingView } = useReadingSettings();
  const quiet = readingView || Boolean(hideCounts);
  const inheritedShowNotes = useContext(ReactionNotesContext);
  const id = useId();

  const root = useRef<HTMLDivElement>(null);
  const reactButton = useRef<HTMLButtonElement>(null);
  const saveButton = useRef<HTMLButtonElement>(null);
  const moreButton = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const pending = useRef(false);
  const restoreFocusTo = useRef<Disclosure | null>(null);

  const [open, setOpen] = useState<Disclosure | null>(null);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [choice, setChoice] = useState<ReactionKind | null>(null);
  const [note, setNote] = useState("");
  const [sentNote, setSentNote] = useState("");
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<ReactionResult | null>(null);

  const mine = result ? result.mine : myReaction ?? null;
  const summary = result?.reactions ?? reactions ?? {};
  const saved = Boolean(savedByMe);
  const disabled = busy || working;
  const remaining = NOTE_LIMIT - note.length;
  const present = KINDS.filter((kind) => (summary[kind] ?? 0) > 0);

  function trigger(which: Disclosure) {
    if (which === "react") return reactButton.current;
    if (which === "save") return saveButton.current;
    return moreButton.current;
  }

  function close(restoreFocus = true) {
    restoreFocusTo.current = restoreFocus ? open : null;
    setOpen(null);
    setError("");
  }

  function toggle(which: Disclosure) {
    // Report must remain reachable while a response is in flight.
    if (which !== "more" && (pending.current || busy)) return;

    if (open === which) {
      close();
      return;
    }

    if (which !== "more" && signedIn === false) {
      signIn();
      return;
    }

    restoreFocusTo.current = null;
    setStatus("");
    setError("");

    if (which === "react") {
      setChoice(mine);
      setNote(sentNote);
    }

    setOpen(which);
  }

  useLayoutEffect(() => {
    if (!open) {
      const which = restoreFocusTo.current;

      if (!which || (which !== "more" && disabled)) return;

      restoreFocusTo.current = null;
      trigger(which)?.focus();
      return;
    }

    const selected = panel.current?.querySelector<HTMLElement>(
      'input[type="radio"]:checked:not(:disabled)',
    );

    const first = panel.current?.querySelector<HTMLElement>(
      'input[type="radio"]:not(:disabled), button:not(:disabled), a[href]',
    );

    // Preserve the reader's position when a failed request re-enables
    // controls inside an already-open picker.
    if (!panel.current?.contains(document.activeElement)) {
      (selected ?? first)?.focus();
    }
  }, [open, disabled]);

  useEffect(() => {
    if (!open) return;

    function outside(event: PointerEvent) {
      if (
        event.target instanceof Node &&
        !root.current?.contains(event.target) &&
        !pending.current
      ) {
        restoreFocusTo.current = null;
        setOpen(null);
        setError("");
      }
    }

    document.addEventListener("pointerdown", outside);

    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  function handleKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Escape" || !open) return;
    event.preventDefault();
    event.stopPropagation();
    close();
  }

  async function run(task: () => Promise<string>) {
    if (pending.current || busy) return;

    pending.current = true;
    setWorking(true);
    setError("");
    setStatus("");

    try {
      const message = await task();
      setStatus(message);
      close();
    } catch {
      setError("couldn’t do that. try again.");
    } finally {
      pending.current = false;
      setWorking(false);
    }
  }

  function submitReaction(remove = false) {
    if (isMe || (!remove && !choice)) return;

    if (signedIn === false) {
      signIn();
      return;
    }

    void run(async () => {
      const trimmed = note.trim();

      const { data } = remove
        ? await api.delete<ReactionResult>(`/posts/react/${postId}`)
        : await api.put<ReactionResult>(`/posts/react/${postId}`, {
            kind: choice,
            ...(trimmed ? { note: trimmed } : {}),
          });

      setResult(data);
      setSentNote(remove ? "" : trimmed);
      setRevision((value) => value + 1);
      onReactionChange?.(data);

      return remove ? "reaction removed" : "reaction sent";
    });
  }

  function plainSave() {
    void run(async () => {
      await onToggleSave(postId);
      return "";
    });
  }

  function saveLater() {
    void run(async () => {
      if (saveForLater) {
        await saveForLater(postId);
      } else {
        await api.put(`/posts/save/${postId}/later`);
      }

      onSaveForLater?.(postId);
      return "saved. it’ll come back";
    });
  }

  const replyContents = (
    <>
      reply
      {!quiet && replyCount !== undefined && replyCount > 0 && (
        <span className={styles.count} aria-hidden="true">
          {replyCount}
        </span>
      )}
    </>
  );

  return (
    <div
      ref={root}
      role="group"
      aria-label="respond"
      className={styles.root}
      onKeyDown={handleKey}
    >
      {present.length > 0 && (
        <div className={styles.summary} aria-label="reactions">
          <span>reactions</span>
          <span className={styles.kinds}>
            {present.map((kind) => {
              const count = summary[kind] ?? 0;

              return (
                <span key={kind} className={styles.kind}>
                  {REACTION_LABELS[kind]}
                  {!quiet && count > 1 && <> {count}</>}
                </span>
              );
            })}
          </span>
        </div>
      )}

      {(showNotes ?? inheritedShowNotes) && (
        <ReactionNotes postId={postId} revision={revision} />
      )}

      <div className={styles.toolbar} role="group" aria-label="post actions">
        {!isMe && (
          <button
            ref={reactButton}
            type="button"
            className={styles.key}
            data-testid={reactTestId}
            data-selected={Boolean(mine)}
            aria-expanded={open === "react"}
            aria-controls={open === "react" ? `${id}-reaction` : undefined}
            aria-label={
              mine
                ? `${REACTION_LABELS[mine]}, your reaction. change reaction`
                : "react"
            }
            disabled={disabled}
            onClick={() => toggle("react")}
          >
            {mine ? (
              <>
                <span aria-hidden="true">✓</span>
                {REACTION_LABELS[mine]}
              </>
            ) : "react"}
          </button>
        )}

        {onReply ? (
          <button
            type="button"
            className={styles.key}
            title="Show replies"
            aria-label="reply"
            aria-expanded={replyExpanded}
            data-testid={replyTestId}
            disabled={disabled}
            onClick={() => {
              close(false);
              onReply(postId);
            }}
          >
            {replyContents}
          </button>
        ) : replyHref ? (
          <Link
            href={replyHref}
            target={linkTarget}
            rel={linkTarget === "_blank" ? "noopener noreferrer" : undefined}
            className={styles.key}
            title="Show replies"
            aria-label="reply"
          >
            {replyContents}
          </Link>
        ) : null}

        {!hideSave && (
          <button
            ref={saveButton}
            type="button"
            className={styles.key}
            data-testid={saveTestId}
            title={saveTitle}
            aria-label={saved ? "saved" : "save"}
            aria-expanded={open === "save"}
            aria-controls={open === "save" ? `${id}-save` : undefined}
            data-selected={saved}
            disabled={disabled}
            onClick={() => toggle("save")}
          >
            {saved ? "saved" : "save"}
            {!quiet && saveCount !== undefined && saveCount > 0 && (
              <span className={styles.count} aria-hidden="true">
                {saveCount}
              </span>
            )}
          </button>
        )}

        {more && (
          <button
            ref={moreButton}
            type="button"
            className={styles.plain}
            aria-expanded={open === "more"}
            aria-controls={open === "more" ? `${id}-more` : undefined}
            onClick={() => toggle("more")}
          >
            more
          </button>
        )}
      </div>

      {open === "react" && !isMe && (
        <div
          ref={panel}
          id={`${id}-reaction`}
          className={styles.picker}
          role="region"
          aria-labelledby={`${id}-pick`}
        >
          <fieldset disabled={disabled}>
            <legend id={`${id}-pick`}>pick a reaction</legend>
            <div className={styles.options}>
              {KINDS.map((kind) => (
                <label key={kind} className={styles.option}>
                  <input
                    type="radio"
                    name={`${id}-kind`}
                    value={kind}
                    checked={choice === kind}
                    onChange={() => setChoice(kind)}
                  />
                  {choice === kind && <span aria-hidden="true">✓</span>}
                  {REACTION_LABELS[kind]}
                </label>
              ))}
            </div>
          </fieldset>

          <div className={styles.noteLabel}>
            <label htmlFor={`${id}-note`}>note (optional)</label>
            {!quiet && remaining <= SHOW_REMAINING_AT && (
              <span className={styles.remaining} aria-live="polite">
                {remaining} left
              </span>
            )}
          </div>

          <input
            id={`${id}-note`}
            className={`${styles.note} keep-case`}
            value={note}
            maxLength={NOTE_LIMIT}
            disabled={disabled}
            aria-describedby={`${id}-visibility`}
            onChange={(event) => {
              setNote(event.target.value.slice(0, NOTE_LIMIT));
            }}
          />

          <p id={`${id}-visibility`} className={styles.muted}>
            name, reaction and note are visible
          </p>

          <div className={styles.submit}>
            <button
              type="button"
              className={styles.primary}
              disabled={disabled || !choice}
              onClick={() => submitReaction()}
            >
              send reaction
            </button>
            <button
              type="button"
              className={styles.plain}
              onClick={() => close()}
            >
              cancel
            </button>
            {mine && (
              <button
                type="button"
                className={styles.plain}
                disabled={disabled}
                onClick={() => submitReaction(true)}
              >
                remove reaction
              </button>
            )}
          </div>
        </div>
      )}

      {open === "save" && !hideSave && (
        <div
          ref={panel}
          id={`${id}-save`}
          className={`${styles.picker} ${styles.savePicker}`}
          role="region"
          aria-labelledby={`${id}-save-heading`}
        >
          <h3 id={`${id}-save-heading`}>save this post</h3>

          <button
            type="button"
            className={styles.choice}
            disabled={disabled}
            onClick={plainSave}
          >
            <Bookmark />
            <span>
              <b>{saved ? "unsave" : "save"}</b>
              <small>
                {saved ? "remove from your private list" : "just your private list"}
              </small>
            </span>
          </button>

          <button
            type="button"
            className={styles.choice}
            disabled={disabled}
            onClick={saveLater}
          >
            <Bookmark later />
            <span>
              <b>save for later</b>
              <small>saved. it’ll come back</small>
            </span>
          </button>

          <button
            type="button"
            className={styles.plain}
            onClick={() => close()}
          >
            cancel
          </button>
        </div>
      )}

      {open === "more" && more && (
        <div
          ref={panel}
          id={`${id}-more`}
          className={styles.morePanel}
          role="group"
          aria-label="more actions"
          onClick={(event) => {
            if (
              event.target instanceof Element &&
              event.target.closest("button, a")
            ) {
              close(false);
            }
          }}
        >
          {more}
        </div>
      )}

      {error && <p className={styles.error} role="alert">{error}</p>}

      <span className={styles.srOnly} role="status" aria-live="polite">
        {status}
      </span>
    </div>
  );
}
