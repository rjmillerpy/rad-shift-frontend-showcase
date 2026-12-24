"use client";

import { useEffect, useRef, useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import { useThread } from "@/hooks/useChat";
import { isAdmin, type Chat, type ChatChannel, type ChatMessage, type SlowMode } from "@/types/group";
import type { Act } from "./ActDialog";
import type { MessageTools } from "./MessageItem";
import Composer from "./Composer";
import MessageList from "./MessageList";
import MessagePreview from "./MessagePreview";
import RulePicker from "./RulePicker";
import { quiet } from "./styles";
import s from "@/components/learning/groupLearning.module.css";
import layout from "./chatLayout.module.css";

type Props = {
  chat: Chat;
  channel: ChatChannel;
  root: ChatMessage;
  revision: number;
  slow?: SlowMode;
  nextSend: number | null;
  onWait: (at: number | null) => void;
  onBack: () => void;
  onAct: (act: Act) => void;
  onChanged: () => void;
} & Pick<MessageTools, "pinned" | "onPin">;

export default function ThreadPanel({
  chat, channel, root, revision, slow, nextSend, onWait, onBack, onAct, onChanged,
  pinned, onPin,
}: Readonly<Props>) {
  const replies = useThread(chat.id, root.id, revision);
  const heading = useRef<HTMLHeadingElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const [reply, setReply] = useState<ChatMessage | null>(null);
  const [closing, setClosing] = useState(false);
  const [rule, setRule] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const closed = Boolean(root.thread?.closed);
  const readOnly = closed || channel.archived || root.state !== "ok" ||
    (chat.kind === "announce" && !root.thread);

  useEffect(() => { heading.current?.focus(); }, [root.id]);

  async function moderate(value: string | null) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await api.put(`/groups/${chat.id}/messages/${root.id}/thread`, { rule: value });
      setClosing(false);
      setRule("");
      heading.current?.focus();
      onChanged();
    } catch (e) {
      setError(errorDetail(e, "couldn’t change this thread.").toLowerCase());
    } finally {
      setBusy(false);
    }
  }

  return (
    <section aria-label="thread" className={`surface ${s.tile} ${layout.thread}`}
      data-role="panel" onKeyDown={(e) => {
        if (e.key !== "Escape" || e.defaultPrevented) return;
        e.preventDefault();
        if (closing) {
          setClosing(false);
          closeButton.current?.focus();
        } else onBack();
      }}>
      <div className={s.spread}>
        <h2 tabIndex={-1} ref={heading}>thread</h2>
        <button type="button" className={s.back} onClick={onBack}>← back to {channel.name}</button>
      </div>
      <MessagePreview message={root} />
      {closed && <p role="status" className={s.item}>
        thread closed. {root.thread?.closed_rule}
      </p>}
      {isAdmin(chat.my_role) && !channel.archived && root.state === "ok" && (
        closed ? <button type="button" disabled={busy}
          onClick={() => void moderate(null)}>reopen thread</button> :
          <button type="button" ref={closeButton} aria-expanded={closing}
            onClick={() => setClosing(!closing)}>close thread</button>
      )}
      {closing && !readOnly && isAdmin(chat.my_role) && <div className={s.form}>
        <RulePicker label="which rule?" chatRules={chat.rules} value={rule} onChange={setRule} />
        <div className={s.row}>
          <button disabled={!rule || busy} onClick={() => void moderate(rule)}>confirm</button>
          <button onClick={() => { setClosing(false); closeButton.current?.focus(); }}>cancel</button>
        </div>
      </div>}
      {error && <p role="alert">{error}</p>}
      {replies.error && <p role="alert">{replies.error}{" "}
        <button onClick={() => void replies.refresh()}>try again</button></p>}
      <MessageList chat={chat} messages={replies.messages} label="thread replies"
        loading={replies.loading} hasMore={replies.has_more} onOlder={() => void replies.loadOlder()}
        readOnly={readOnly} onReply={setReply} onAct={onAct} onChanged={onChanged}
        pinned={pinned} onPin={onPin} />
      {channel.archived && <p style={quiet}>archived · read only</p>}
      {!readOnly && <>
        <p style={quiet}>replying in this thread · everyone in {channel.name} can see it.</p>
        <Composer chat={chat} thread={root.id} slow={slow} nextSend={nextSend} onWait={onWait}
          replyTo={reply} onClearReply={() => setReply(null)} onSent={onChanged} />
      </>}
    </section>
  );
}
