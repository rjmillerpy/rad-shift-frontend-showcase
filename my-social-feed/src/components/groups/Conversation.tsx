"use client";

import { useEffect, useRef, useState } from "react";
import { isAdmin, type Chat, type ChatChannel, type ChatMessage, type ChatOverview } from "@/types/group";
import type { CatchUp, Game } from "@/types/group";
import CatchUpCard from "./CatchUpCard";
import { GamePanel, GameRequests, StartGame } from "./Games";
import WidgetsPanel from "./widgets/WidgetsPanel";
import type { Act } from "./ActDialog";
import ChannelPicker from "./ChannelPicker";
import Composer from "./Composer";
import MessageList from "./MessageList";
import MessagePreview from "./MessagePreview";
import SlowModeControl from "./SlowModeControl";
import ThreadPanel from "./ThreadPanel";
import { useChatPins } from "./useChatPins";
import { quiet } from "./styles";
import s from "@/components/learning/groupLearning.module.css";
import layout from "./chatLayout.module.css";

type Props = {
  chat: Chat;
  overview: ChatOverview | null;
  channel: number;
  messages: ChatMessage[];
  hasMore: boolean;
  loading: boolean;
  revision: number;
  onOlder: () => void;
  onSelect: (id: number) => void;
  onAct: (act: Act) => void;
  onChanged: () => void;
  catchUp?: CatchUp | null;
  dismissCatchUp?: () => void;
};

type Draft = {
  text: string;
  image: File | null;
  reply: ChatMessage | null;
  scroll: number;
};

export default function Conversation({
  chat, overview, channel, messages, hasMore, loading, revision,
  onOlder, onSelect, onAct, onChanged, catchUp, dismissCatchUp,
}: Readonly<Props>) {
  const announce = chat.kind === "announce";
  const showChannels = !announce && overview?.tools.channels;
  const main: ChatChannel = {
    id: 0, name: announce ? "announcements" : "main chat",
    archived: false, pins: overview?.main_pins ?? 0,
  };
  const channels = [main, ...(showChannels ? overview?.channels ?? [] : [])];
  const selected = channels.find((c) => c.id === channel) ?? main;
  const drafts = useRef(new Map<number, Draft>());
  const column = useRef<HTMLDivElement>(null);

  function select(id: number) {
    if (id === channel) return;
    const log = column.current?.querySelector<HTMLElement>('[role="log"]');
    const draft = drafts.current.get(channel);
    if (draft && log) draft.scroll = log.scrollTop;
    onSelect(id);
  }

  return (
    <div className={layout.room}>
      <div className={showChannels ? layout.withChannels : undefined}>
        {showChannels && <ChannelPicker chat={chat} current={selected}
          channels={channels} onSelect={select} onChanged={onChanged} />}
        <div ref={column} className={layout.column}>
          <ChannelConversation key={channel} chat={chat} channel={selected}
            catchUp={catchUp} dismissCatchUp={dismissCatchUp}
            overview={overview} messages={messages} hasMore={hasMore} loading={loading}
            revision={revision} onOlder={onOlder} onAct={onAct} onChanged={onChanged}
            draft={drafts.current.get(channel)}
            saveDraft={(draft) => drafts.current.set(channel, draft)} />
        </div>
      </div>
    </div>
  );
}

type ChannelProps = Omit<Props, "channel" | "onSelect"> & {
  channel: ChatChannel;
  draft?: Draft;
  saveDraft: (draft: Draft) => void;
};

function ChannelConversation({
  chat, overview, channel, messages, hasMore, loading, revision,
  onOlder, onAct, onChanged, draft, saveDraft, catchUp, dismissCatchUp,
}: Readonly<ChannelProps>) {
  const [reply, setReply] = useState<ChatMessage | null>(draft?.reply ?? null);
  const [rootId, setRootId] = useState<number | null>(null);
  const [panel, setPanel] = useState<"widgets" | "start" | number | null>(null);
  const [updates, setUpdates] = useState<Record<number, Game>>({});
  const [notice, setNotice] = useState("");
  const [jump, setJump] = useState<number | null>(null);
  const requestedPage = useRef<number | null>(null);
  const [jumpError, setJumpError] = useState("");
  const [jumpAttempt, setJumpAttempt] = useState(0);
  const [wait, setWait] = useState<number | null>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const main = useRef<HTMLDivElement>(null);
  const restored = useRef(false);
  const admin = isAdmin(chat.my_role);
  const tools = overview?.tools;
  const announce = chat.kind === "announce";
  const root = announce || tools?.threads
    ? messages.find((m) => m.id === rootId && (!announce || !!m.thread))
    : undefined;
  const slow = overview?.slow_modes.find((mode) =>
    mode.channel_id === channel.id && (!mode.until || mode.until * 1000 > Date.now()));
  const pins = useChatPins(chat.id, channel.id, Boolean(tools?.pins), channel.pins,
    admin && !channel.archived, revision, onChanged);
  const stream = messages.map((message) => {
    const game = message.game;
    const local = game && updates[game.id];
    if (!game || !local || game.status === "ended" ||
      (local.status !== "ended" && game.moves.length >= local.moves.length)) return message;
    return { ...message, game: local };
  });
  const game = tools?.games && typeof panel === "number"
    ? stream.find((m) => m.id === panel && m.state === "ok")?.game
    : undefined;
  const widgets = panel === "widgets" && tools?.widgets;
  const starting = panel === "start" && tools?.games && !channel.archived;
  const split = Boolean(root || widgets || starting || game);
  const first = messages[0]?.id;

  useEffect(() => {
    if (loading || restored.current) return;
    restored.current = true;
    const log = main.current?.querySelector<HTMLElement>('[role="log"]');
    if (log && draft && draft.scroll >= 0) log.scrollTop = draft.scroll;
  }, [loading, draft]);

  useEffect(() => {
    if (!slow) setWait(null);
  }, [slow]);

  useEffect(() => {
    if (jump === null || loading) return;
    const target = main.current?.querySelector<HTMLElement>(`#message-${jump}`);
    if (target) {
      target.focus({ preventScroll: true });
      target.scrollIntoView?.({ block: "center", behavior: "instant" });
      setJump(null);
      setJumpError("");
      dismissCatchUp?.();
      return;
    }
    if (!hasMore || first === undefined || first <= jump) {
      setJumpError("this message isn’t in the current channel or is no longer available.");
      setJump(null);
      return;
    }
    if (requestedPage.current === first) return;
    requestedPage.current = first;
    onOlder();
  }, [jump, loading, hasMore, first, messages, onOlder, dismissCatchUp, jumpAttempt]);

  function goTo(id: number | null) {
    setJumpError("");
    requestedPage.current = null;
    setJump(id);
    if (id !== null) return;
    dismissCatchUp?.();
    const log = main.current?.querySelector<HTMLElement>('[role="log"]');
    if (log) {
      log.scrollTop = log.scrollHeight;
      log.focus({ preventScroll: true });
      log.scrollIntoView?.({ block: "nearest", behavior: "instant" });
    }
  }

  function openPanel(next: "widgets" | "start" | number, button: HTMLButtonElement) {
    trigger.current = button;
    setRootId(null);
    setPanel(next);
    setNotice("");
  }

  function back() {
    const id = rootId;
    setRootId(null);
    setPanel(null);
    requestAnimationFrame(() => {
      const target = trigger.current?.isConnected
        ? trigger.current : document.getElementById(`message-${id}`);
      target?.focus({ preventScroll: true });
    });
  }

  function openThread(message: ChatMessage, button: HTMLButtonElement) {
    trigger.current = button;
    setPanel(null);
    setRootId(message.id);
  }

  return (
    <div className={split ? layout.split : undefined}>
      <div ref={main} className={layout.column}>
        {catchUp && dismissCatchUp && <CatchUpCard value={catchUp}
          dismiss={() => {
            setJump(null);
            setJumpError("");
            dismissCatchUp();
            main.current?.querySelector<HTMLElement>('[role="log"]')?.focus({ preventScroll: true });
          }} onJump={goTo} />}
        {jumpError && <p role="alert">{jumpError}</p>}
        {jump !== null && <div role="status" className={s.row}>
          looking for the message…
          <button type="button" onClick={() => setJump(null)}>cancel</button>
          {!loading && <button type="button" onClick={() => {
            requestedPage.current = null;
            setJumpAttempt((n) => n + 1);
          }}>try again</button>}
        </div>}
        <header className={`${s.spread} ${layout.channelHeader}`}>
          {announce ? <p style={quiet}>
            {chat.i_post ? "you can post here." : "only named posters can post here."}
          </p> : <h2>{channel.name}</h2>}
          <div className={s.row}>
            {tools?.widgets && <button type="button" aria-expanded={Boolean(widgets)}
              onClick={(e) => widgets ? back() : openPanel("widgets", e.currentTarget)}>widgets</button>}
            {tools?.pins && channel.pins > 0 && (
              <button type="button" aria-expanded={pins.open}
                onClick={(e) => pins.show(e.currentTarget)}>pinned</button>
            )}
            {overview && admin && !channel.archived &&
              <SlowModeControl chat={chat} channel={channel.id} mode={slow} onChanged={onChanged} />}
          </div>
        </header>
        {tools?.pins && pins.open && (
          <section aria-label="pinned messages" className={`surface ${s.tile}`} data-role="panel"
            onKeyDown={(e) => { if (e.key === "Escape") pins.close(); }}>
            <div className={s.spread}>
              <h3 tabIndex={-1} ref={pins.heading}>pinned messages</h3>
              <button type="button" onClick={pins.close}>close</button>
            </div>
            {pins.limit && <p role="alert">{pins.limit}</p>}
            {pins.loading && <p role="status">loading…</p>}
            {!pins.loading && !pins.items.length && !pins.error && <p>nothing pinned.</p>}
            {pins.items.map((m) => (
              <div key={m.id}>
                <MessagePreview message={m} />
                {pins.change && <button type="button" disabled={pins.busy}
                  onClick={(e) => void pins.change?.(m, false, e.currentTarget)}>unpin</button>}
              </div>
            ))}
          </section>
        )}
        {tools?.pins && pins.error && <p role="alert">{pins.error}{" "}
          <button type="button" onClick={() => void pins.load()}>try again</button></p>}
        {tools?.games && <GameRequests chatId={chat.id} revision={revision} onChanged={onChanged} />}
        {notice && <p role="status">{notice}</p>}
        <MessageList chat={chat} messages={stream} hasMore={hasMore} loading={loading}
          onOlder={onOlder} onReply={setReply} onAct={onAct} onChanged={onChanged}
          readOnly={channel.archived} openThread={root?.id}
          onGame={tools?.games ? (message, button) => openPanel(message.id, button) : undefined}
          onThread={announce || tools?.threads ? openThread : undefined}
          pinned={pins.pinned} onPin={pins.change} />
        {announce && <p style={quiet}>
          notifications · {chat.notify === "all" ? "all posts"
            : chat.notify === "mentions" ? "mentions" : "off"}
          {" · "}change in people, rules and log → settings
        </p>}
        {channel.archived ? <p role="status" style={quiet}>archived · read only</p> :
          announce && !chat.i_post ? null :
          <Composer chat={chat} channel={channel.id} slow={slow} nextSend={wait} onWait={setWait}
            pollsEvents={tools?.polls_events}
            onGame={tools?.games ? (button) => openPanel("start", button) : undefined}
            initialDraft={draft} onDraft={(text, image) => saveDraft({
              text, image, reply, scroll: draft?.scroll ?? -1,
            })}
            replyTo={reply} onClearReply={() => setReply(null)} onSent={onChanged} />}
      </div>
      {widgets && <WidgetsPanel chat={chat} revision={revision} onBack={back} />}
      {starting && <StartGame chat={chat} onBack={back} onAsked={(partner) => {
        back();
        setNotice(`asked ${partner} to play. the game will appear here if they join.`);
      }} />}
      {game && <GamePanel key={game.id} chat={chat} game={game} onBack={back}
        readOnly={channel.archived || Boolean(chat.muted_until && chat.muted_until * 1000 > Date.now())}
        onUpdate={(updated) => {
          setUpdates((old) => ({ ...old, [updated.id]: updated }));
          onChanged();
        }} />}
      {root && <ThreadPanel key={root.id} chat={chat} root={root} channel={channel}
        revision={revision} slow={slow} nextSend={wait} onWait={setWait}
        onBack={back} onAct={onAct} onChanged={onChanged}
        pinned={pins.pinned} onPin={pins.change} />}
    </div>
  );
}
