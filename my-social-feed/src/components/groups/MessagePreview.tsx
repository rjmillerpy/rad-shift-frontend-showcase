import { when } from "@/lib/dates";
import { proxyIfNeeded } from "@/lib/utils";
import type { ChatMessage } from "@/types/group";
import s from "@/components/learning/groupLearning.module.css";
import layout from "./chatLayout.module.css";
import { quiet } from "./styles";
import SharedPost from "./SharedPost";

type Props = Readonly<{ message: ChatMessage }>;

/** Shared surface for the timeline, thread root and pinned previews. */
export function MessageBody({ message: m }: Props) {
  const tool = m.kind === "poll" || m.kind === "event";
  const own = m.mine && !tool;
  return (
    <div
      className={`surface ${layout.bubble} ${own ? s.primary : s.item}`}
      data-role={own ? "primary" : "panel"}
    >
      {m.kind === "poll" && <small>chat poll</small>}
      {m.kind === "event" && <small>event</small>}
      {(m.kind === "event" ? m.event?.title ?? m.text : m.text) && (
        <div className={`keep-case ${layout.messageText}`}>
          {m.kind === "event" ? m.event?.title ?? m.text : m.text}
        </div>
      )}
      {m.image_url && (
        <img className={layout.messageImage}
          src={proxyIfNeeded(m.image_url)} crossOrigin="anonymous"
          alt={`Picture from ${m.username}`} />
      )}
      {m.kind === "post" && (m.post
        ? <div className={layout.sharedPost}><SharedPost post={m.post} /></div>
        : <p style={quiet}>This post isn&apos;t available any more.</p>)}
    </div>
  );
}

/** A second rendering of a message without duplicate message ids or actions. */
export default function MessagePreview({ message: m }: Props) {
  return (
    <article className={layout.message} data-mine={m.mine}>
      <div style={quiet}>
        {m.state !== "blocked" && m.username && <span className="keep-case">{m.username} · </span>}
        {when(m.created_at)}
      </div>
      {m.state !== "ok" ? (
        <p className={`surface ${layout.bubble} ${layout.unavailable}`} data-role="panel">
          {m.state === "blocked" ? "message hidden" : "message unavailable"}
        </p>
      ) : <MessageBody message={m} />}
    </article>
  );
}
