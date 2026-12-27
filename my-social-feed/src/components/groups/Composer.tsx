"use client";
import { useEffect, useRef, useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import { when } from "@/lib/dates";
import type { Chat, ChatMessage, SlowMode } from "@/types/group";
import { linkButton, quiet, row } from "./styles";
import s from "@/components/learning/groupLearning.module.css";
import layout from "./chatLayout.module.css";
import ToolForm from "./ToolForm";
import AudienceReview from "./AudienceReview";

export const MAX_CHAT_TEXT = 4000;
const MENTION = /(^|\s)@(\S*)$/;
const MAX_SUGGESTIONS = 5;

type Props = {
  chat: Chat; replyTo: ChatMessage | null;
  onClearReply: () => void; onSent: () => void;
  channel?: number; thread?: number; slow?: SlowMode;
  pollsEvents?: boolean;
  onGame?: (trigger: HTMLButtonElement) => void;
  nextSend?: number | null; onWait?: (at: number | null) => void;
  initialDraft?: { text: string; image: File | null };
  onDraft?: (text: string, image: File | null) => void;
};

function localTime(unix: number) {
  return new Date(unix * 1000).toLocaleTimeString("en-US", {
    hour: "numeric", minute: "2-digit", hour12: true,
  }).toLowerCase();
}

/** Text, a picture, a reply and @mentions. */
export default function Composer({
  chat, replyTo, onClearReply, onSent, channel = 0, thread, slow, nextSend, onWait,
  initialDraft, onDraft, pollsEvents, onGame,
}: Readonly<Props>) {
  const announcement = chat.kind === "announce" && !thread;
  const [review, setReview] = useState<{
    text: string; image: File | null;
  } | null>(null);
  const [more, setMore] = useState(false);
  const [tool, setTool] = useState<"poll" | "event" | null>(null);
  const moreButton = useRef<HTMLButtonElement>(null);
  const enabled = Boolean((pollsEvents || onGame) && !thread);
  const [text, setText] = useState(initialDraft?.text ?? "");
  const [image, setImage] = useState<File | null>(initialDraft?.image ?? null);
  useEffect(() => {
    onDraft?.(text, image);
  }, [text, image, replyTo, onDraft]);
  const [error, setError] = useState("");
  const [retryAt, setRetryAt] = useState<number | null>(null);
  const next = Math.max(retryAt ?? 0, nextSend ?? 0, slow?.my_next_send_at ?? 0);
  const active = slow && (!slow.until || slow.until * 1000 > Date.now());
  useEffect(() => {
    if (slow?.my_next_send_at) setRetryAt(null);
  }, [slow?.my_next_send_at]);
  const [sending, setSending] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (!enabled) setMore(false);
    if (!enabled || !pollsEvents) setTool(null);
  }, [enabled, pollsEvents]);

  function closeTool() {
    setTool(null);
    setMore(false);
    requestAnimationFrame(() => box.current?.focus());
  }

  if (announcement && !chat.i_post) return null;

  if (chat.muted_until && chat.muted_until * 1000 > Date.now()) {
    return <p role="status">You&apos;re muted here until {when(chat.muted_until)}. {chat.mute_rule}</p>;
  }

  const typed = MENTION.exec(text)?.[2]?.toLowerCase();
  const suggestions = typed === undefined ? [] : chat.members
    .map((m) => m.username)
    .filter((name) => name !== chat.my_username && name.toLowerCase().startsWith(typed))
    .slice(0, MAX_SUGGESTIONS);
  const ready = Boolean(text.trim() || image) && !sending;

  function edit() {
    setReview(null);
    requestAnimationFrame(() => box.current?.focus());
  }

  function submit() {
    if (!ready || review) return;
    if (announcement) {
      setError("");
      setReview({ text: text.trim(), image });
    } else void send();
  }

  const send = async (approved = false) => {
    if (!ready || (announcement && (!approved || !review || !chat.i_post))) return;
    const body = review ?? { text: text.trim(), image };
    setSending(true);
    setError("");
    const form = new FormData();
    if (body.text) form.append("text", body.text);
    if (body.image) form.append("image", body.image);
    if (replyTo && !announcement) form.append("reply_to", String(replyTo.id));
    if (thread) form.append("thread_of", String(thread));
    else if (channel && !announcement) form.append("channel_id", String(channel));
    try {
      await api.post(`/groups/${chat.id}/messages`, form);
      if (announcement) edit();
      setText("");
      setImage(null);
      setRetryAt(null);
      onWait?.(null);
      if (picker.current) picker.current.value = "";
      onClearReply();
      onSent();
    } catch (e) {
      const response = (e as {
        response?: { status?: number; headers?: Record<string, string> };
      }).response;
      if (response?.status === 429) {
        const at = Number(response.headers?.["x-next-send-at"] ?? response.headers?.["X-Next-Send-At"]);
        if (Number.isFinite(at) && at > 0) {
          setRetryAt(at);
          onWait?.(at);
          box.current?.focus();
        }
      }
      if (announcement) edit();
      setError(errorDetail(e, "Couldn't send"));
    } finally {
      setSending(false);
    }
  };

  return (
    <div className={layout.room} style={{ paddingTop: 8 }}>
      {announcement && !tool && <>
        <h3>new announcement</h3>
        <p style={quiet}>everyone here can read it. reactions only until a poster opens a thread.</p>
      </>}
      {active && <p style={quiet}>
        slow mode · one message every {slow.seconds === 30 ? "30 sec" : `${slow.seconds / 60} min`}
      </p>}
      {next * 1000 > Date.now() && <p role="status" style={quiet}>
        you can send again at{" "}
        <time dateTime={new Date(next * 1000).toISOString()}>
          {localTime(next)}
        </time>
      </p>}
      {enabled && pollsEvents && tool && <ToolForm key={tool} kind={tool} chatId={chat.id}
        channel={channel} announce={announcement} close={closeTool}
        onWait={(at) => { setRetryAt(at); onWait?.(at); }}
        saved={() => {
          setRetryAt(null);
          onWait?.(null);
          onSent();
        }} />}
      <form hidden={enabled && Boolean(pollsEvents) && tool !== null}
        className={announcement ? `surface ${s.tile} ${layout.announcementForm}` : undefined}
        data-role={announcement ? "panel" : undefined}
        onSubmit={(e) => { e.preventDefault(); submit(); }}>
      {replyTo && !announcement && (
        <div style={quiet}>
          Replying to <span className="keep-case">{replyTo.username}</span>: {replyTo.text ? <span className="keep-case">{replyTo.text.slice(0, 80)}</span> : "a picture or post"}{" "}
          <button type="button" style={linkButton} onClick={onClearReply}>Cancel reply</button>
        </div>
      )}
      {suggestions.length > 0 && (
        <div role="group" aria-label="People to mention" style={row}>
          {suggestions.map((name) => (
            <button key={name} type="button" onClick={() => { setText(text.replace(MENTION, `$1@${name} `)); box.current?.focus(); }} className="keep-case">@{name}</button>
          ))}
        </div>
      )}
      <div style={{ display: "flex", gap: 8 }}>
        <textarea
          ref={box}
          aria-label={thread ? "reply in thread" : announcement ? "announcement" : `Message ${chat.name}`}
          className="surface keep-case" data-role="input"
          value={text}
          maxLength={MAX_CHAT_TEXT}
          rows={announcement ? 5 : 2}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              if (!e.repeat) submit();
            }
          }}
          style={{ flex: 1, minWidth: 0 }}
        />
        <button type="submit" className={s.primary} disabled={!ready}>
          {announcement ? "review post" : sending ? "Sending…" : "Send"}
        </button>
      </div>
      <label className={s.picture}>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24"
          fill="none" stroke="currentColor" strokeWidth="1.8"
          strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="4" width="18" height="16" rx="2" />
          <circle cx="8" cy="9" r="1.5" />
          <path d="m3 17 5-5 4 4 4-5 5 6" />
        </svg>
        add a picture
        <input ref={picker} type="file" accept="image/*"
          onChange={(e) => setImage(e.target.files?.[0] ?? null)} />
      </label>
      {enabled && <div className={s.row} onKeyDown={(e) => {
        if (e.key === "Escape" && more) {
          e.preventDefault();
          setMore(false);
          moreButton.current?.focus();
        }
      }}>
        <button type="button" ref={moreButton} disabled={sending}
          aria-expanded={more} onClick={() => setMore(!more)}>more</button>
        {more && <div role="group" aria-label="more ways to post"
          className={`surface ${s.item} ${s.row}`} data-role="panel">
          {pollsEvents && (["poll", "event"] as const).map((kind) => (
            <button type="button" key={kind} disabled={sending}
              onClick={() => {
                setMore(false);
                setTool(kind);
              }}>{kind}</button>
          ))}
          {onGame && <button type="button" disabled={sending} onClick={() => {
            setMore(false);
            if (moreButton.current) onGame(moreButton.current);
          }}>start a game</button>}
        </div>}
      </div>}
      {image && <span role="status" className={`${s.pictureName} keep-case`}>
        {image.name}
      </span>}
      {error && <p role="alert">{error}</p>}
      </form>
      {announcement && review && <AudienceReview chatId={chat.id}
        onCancel={edit} onPublish={() => send(true)}>
        <article className={`surface ${layout.announcement}`} data-role="panel">
          {review.text && <div className={`keep-case ${layout.messageText}`}>{review.text}</div>}
          {review.image && <p className="keep-case">picture · {review.image.name}</p>}
          <small>reactions only</small>
        </article>
      </AudienceReview>}
    </div>
  );
}
