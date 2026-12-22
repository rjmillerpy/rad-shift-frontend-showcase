"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  REPLY_INTENT_LABELS,
  type ReplyIntent,
  type ReplySource,
} from "@/types/post";
import ReplySourceCard from "./ReplySourceCard";
import {
  MAX_SOURCE_QUOTE_LENGTH,
  MAX_SOURCE_URL_LENGTH,
  parseSourceUrl,
  type ReplyExtrasValue,
} from "./replyExtras";
import styles from "./ReplyExtras.module.css";

type ReplyExtrasProps = {
  value: ReplyExtrasValue;
  onChange: (value: ReplyExtrasValue) => void;
  parentText?: string;
  parentUsername?: string;
  disabled?: boolean;
};

type SourceMode = "link" | "quote" | null;

const intents = Object.keys(REPLY_INTENT_LABELS) as ReplyIntent[];

export default function ReplyExtras({
  value,
  onChange,
  parentText,
  parentUsername,
  disabled = false,
}: Readonly<ReplyExtrasProps>) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<SourceMode>(null);
  const [url, setUrl] = useState("");
  const [quote, setQuote] = useState("");
  const [error, setError] = useState("");

  const parentRef = useRef<HTMLTextAreaElement>(null);
  const linkRef = useRef<HTMLInputElement>(null);
  const passageRef = useRef<HTMLTextAreaElement>(null);

  // Opening the link or quote field moves focus into it; with the post's
  // own text to pick from, the quote opens on that instead.
  useEffect(() => {
    if (mode === "link") linkRef.current?.focus();
    else if (mode === "quote" && !parentText) passageRef.current?.focus();
  }, [mode, parentText]);
  const focusRemove = useRef(false);
  const focusAddLink = useRef(false);

  function chooseMode(next: Exclude<SourceMode, null>) {
    setMode((current) => current === next ? null : next);
    setError("");
  }

  function attach(source: ReplySource) {
    focusRemove.current = true;
    onChange({ ...value, source });
    setMode(null);
    setUrl("");
    setQuote("");
    setError("");
  }

  function attachLink() {
    const trimmed = url.trim();
    const parsed = parseSourceUrl(trimmed);

    if (!parsed) {
      setError("enter a valid http or https link, up to 2048 characters.");
      return;
    }

    attach({
      kind: "link",
      url: trimmed,
      domain: parsed.hostname,
    });
  }

  function useSelection() {
    const field = parentRef.current;
    if (!field) return;

    const selection = field.value.slice(
      field.selectionStart,
      field.selectionEnd,
    );

    if (!selection.trim()) {
      setError("select a passage from the post first.");
      return;
    }

    if (Array.from(selection).length > MAX_SOURCE_QUOTE_LENGTH) {
      setError("choose a passage of 280 characters or fewer.");
      return;
    }

    setQuote(selection);
    setError("");
  }

  function attachQuote() {
    if (!quote.trim()) {
      setError("select or paste a passage from the post.");
      return;
    }

    if (Array.from(quote).length > MAX_SOURCE_QUOTE_LENGTH) {
      setError("choose a passage of 280 characters or fewer.");
      return;
    }

    if (parentText !== undefined && !parentText.includes(quote)) {
      setError("that quote isn't in the post");
      return;
    }

    attach({ kind: "quote", text: quote });
  }

  function removeSource() {
    focusAddLink.current = true;
    onChange({ intent: value.intent });
    setMode(null);
    setUrl("");
    setQuote("");
    setError("");
  }

  return (
    <div className={styles.root}>
      <button
        type="button"
        className={styles.disclosure}
        aria-expanded={open}
        aria-controls={`${id}-extras`}
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
      >
        <span aria-hidden="true">{open ? "−" : "+"}</span>
        {" "}link, quote or tag
      </button>

      <div
        id={`${id}-extras`}
        className={styles.extras}
        hidden={!open}
      >
        <div
          role="group"
          aria-labelledby={`${id}-source`}
          className={styles.group}
        >
          <div className={styles.field} id={`${id}-source`}>
            source <span className={styles.muted}>(optional)</span>
          </div>

          {!value.source && (
            <>
              <div className={styles.choices}>
                <button
                  ref={(button) => {
                    if (button && focusAddLink.current) {
                      focusAddLink.current = false;
                      button.focus();
                    }
                  }}
                  type="button"
                  className={styles.choice}
                  aria-expanded={mode === "link"}
                  aria-controls={`${id}-link`}
                  disabled={disabled}
                  onClick={() => chooseMode("link")}
                >
                  add link
                </button>

                <button
                  type="button"
                  className={styles.choice}
                  aria-expanded={mode === "quote"}
                  aria-controls={`${id}-quote`}
                  disabled={disabled}
                  onClick={() => chooseMode("quote")}
                >
                  quote post
                </button>
              </div>

              <div id={`${id}-link`} hidden={mode !== "link"}>
                {mode === "link" && (
                  <div className={styles.linkRow}>
                    <input
                      type="url"
                      inputMode="url"
                      className={`${styles.input} keep-case`}
                      aria-label="source link"
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? `${id}-error` : undefined}
                      value={url}
                      autoComplete="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      placeholder="https://"
                      maxLength={MAX_SOURCE_URL_LENGTH}
                      disabled={disabled}
                      ref={linkRef}
                      onChange={(event) => {
                        setUrl(event.target.value);
                        setError("");
                      }}
                      onKeyDown={(event) => {
                        if (
                          event.key === "Enter" &&
                          !event.nativeEvent.isComposing
                        ) {
                          event.preventDefault();
                          attachLink();
                        }
                      }}
                    />

                    <button
                      type="button"
                      className={styles.choice}
                      disabled={disabled}
                      onClick={attachLink}
                    >
                      attach
                    </button>
                  </div>
                )}
              </div>

              <div id={`${id}-quote`} hidden={mode !== "quote"}>
                {mode === "quote" && (
                  <div className={styles.quoteEditor}>
                    {parentText && (
                      <>
                        <label htmlFor={`${id}-parent`}>
                          select a passage from the post
                        </label>
                        <textarea
                          ref={parentRef}
                          id={`${id}-parent`}
                          className={`${styles.input} keep-case`}
                          value={parentText}
                          rows={4}
                          readOnly
                          disabled={disabled}
                        />
                        <button
                          type="button"
                          className={styles.plain}
                          disabled={disabled}
                          onClick={useSelection}
                        >
                          use selection
                        </button>
                      </>
                    )}

                    <label htmlFor={`${id}-passage`}>
                      {parentText
                        ? "or paste the exact passage"
                        : "paste a passage from the post"}
                    </label>

                    <textarea
                      id={`${id}-passage`}
                      className={`${styles.input} keep-case`}
                      value={quote}
                      rows={3}
                      aria-invalid={Boolean(error)}
                      aria-describedby={
                        error
                          ? `${id}-count ${id}-error`
                          : `${id}-count`
                      }
                      disabled={disabled}
                      ref={passageRef}
                      onChange={(event) => {
                        setQuote(event.target.value);
                        setError("");
                      }}
                    />

                    <span id={`${id}-count`} className={styles.muted}>
                      {Array.from(quote).length} / {MAX_SOURCE_QUOTE_LENGTH}
                    </span>

                    <button
                      type="button"
                      className={styles.choice}
                      disabled={disabled}
                      onClick={attachQuote}
                    >
                      attach
                    </button>
                  </div>
                )}
              </div>

              {error && (
                <p id={`${id}-error`} role="alert" className={styles.error}>
                  {error}
                </p>
              )}
            </>
          )}

          <div aria-live="polite">
            {value.source && (
              <div className={styles.attached}>
                <ReplySourceCard
                  source={value.source}
                  parentUsername={parentUsername}
                  preview
                />
                <button
                  ref={(button) => {
                    if (button && focusRemove.current) {
                      focusRemove.current = false;
                      button.focus();
                    }
                  }}
                  type="button"
                  className={styles.plain}
                  disabled={disabled}
                  onClick={removeSource}
                >
                  remove
                </button>
              </div>
            )}
          </div>
        </div>

        <div
          role="group"
          aria-labelledby={`${id}-tag`}
          className={styles.group}
        >
          <div className={styles.field} id={`${id}-tag`}>
            tag <span className={styles.muted}>(optional)</span>
          </div>

          <div className={styles.choices}>
            {intents.map((intent) => {
              const selected = value.intent === intent;

              return (
                <button
                  key={intent}
                  type="button"
                  className={styles.choice}
                  aria-pressed={selected}
                  disabled={disabled}
                  onClick={() => onChange({
                    ...value,
                    intent: selected ? undefined : intent,
                  })}
                >
                  {selected && <span aria-hidden="true">✓ </span>}
                  {REPLY_INTENT_LABELS[intent]}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
