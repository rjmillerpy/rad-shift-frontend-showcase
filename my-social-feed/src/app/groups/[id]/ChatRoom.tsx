"use client";
import { useEffect, useId, useRef, useState } from "react";
import ThisMonth from "@/components/learning/ThisMonth";
import BoardList from "@/components/learning/BoardList";
import styles from "@/components/learning/groupLearning.module.css";
import layout from "@/components/groups/chatLayout.module.css";
import Link from "next/link";
import FloatingButtons from "@/components/FloatingButtons";
import AboutChat from "@/components/groups/AboutChat";
import ActDialog, { type Act } from "@/components/groups/ActDialog";
import Composer from "@/components/groups/Composer";
import Conversation from "@/components/groups/Conversation";
import { useCatchUp } from "@/components/groups/CatchUpCard";
import MessageList from "@/components/groups/MessageList";
import ClubRoom from "@/components/learning/ClubRoom";
import { quiet } from "@/components/groups/styles";
import { useChat } from "@/hooks/useChat";
import type { ChatMessage } from "@/types/group";

const tabs = [
  { key: "chat", label: "chat" },
  { key: "month", label: "this month" },
  { key: "board", label: "board" },
] as const;

function readTab() {
  const value = new URLSearchParams(window.location.search).get("tab");
  return Math.max(0, tabs.findIndex((tab) => tab.key === value));
}

export default function ChatRoom({ chatId }: Readonly<{ chatId: number }>) {
  const [channel, setChannel] = useState(0);
  const [selected, setSelected] = useState(0);
  const activeChannel = selected === 0 ? channel : 0;
  const { catchUp, dismiss } = useCatchUp(chatId);
  const { chat, messages, hasMore, error, refresh, loadOlder,
    overview, revision, loading, toolsError } = useChat(chatId, activeChannel);
  const restored = useRef<number | null>(null);
  const [about, setAbout] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [act, setAct] = useState<Act | null>(null);
  const changed = () => void refresh();
  const toggleAbout = () => setAbout((on) => !on);
  const postId = chat?.club_post_id;
  const club = typeof postId === "number";
  const announce = chat?.kind === "announce";
  const count = chat?.member_count ?? chat?.members.length ?? 0;
  const tabId = useId();
  const buttons = useRef<Array<HTMLButtonElement | null>>([]);

  function chooseChannel(id: number) {
    setChannel(id);
    try {
      window.localStorage.setItem(`radshift:group:${chatId}:channel`, String(id));
    } catch {
      // Private browsing can disable storage.
    }
  }

  useEffect(() => {
    if (announce) {
      setChannel(0);
      return;
    }
    if (!overview || chat?.id !== chatId) return;
    const valid = (id: number) => overview.tools.channels &&
      overview.channels.some((c) => c.id === id);
    if (restored.current !== chatId) {
      restored.current = chatId;
      let saved = 0;
      try {
        saved = Number(window.localStorage.getItem(`radshift:group:${chatId}:channel`));
      } catch {
        // Continue in main chat.
      }
      setChannel(valid(saved) ? saved : 0);
    } else if (channel && !valid(channel)) {
      setChannel(0);
    }
  }, [overview, chat?.id, chatId, channel, announce]);

  useEffect(() => {
    function sync() {
      setSelected(readTab());
      setAbout(false);
    }
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, [chatId]);

  function select(index: number) {
    const url = new URL(window.location.href);
    url.searchParams.set("tab", tabs[index].key);
    if (url.href !== window.location.href) {
      window.history.pushState(null, "", url);
    }
    setAbout(false);
    setSelected(index);
    buttons.current[index]?.focus();
  }

  function navigate(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    const destinations: Record<string, number> = {
      ArrowRight: (index + 1) % tabs.length,
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    };
    if (!Object.prototype.hasOwnProperty.call(destinations, event.key)) return;
    event.preventDefault();
    select(destinations[event.key]);
  }

  const content = chat && (about ? (
    <AboutChat chat={chat} overview={overview} onAct={setAct} onChanged={changed} />
  ) : (
    <>
      {chat.older_messages_waiting && <p role="status" style={quiet}>Older messages are hidden: not everyone who came back agreed to show them.</p>}
      {announce || club || tabs[selected].key === "chat" ? (
        <Conversation key={chat.id} chat={chat} overview={overview}
          catchUp={catchUp} dismissCatchUp={dismiss}
          channel={announce ? 0 : activeChannel} messages={messages} hasMore={hasMore}
          loading={loading} revision={revision} onSelect={chooseChannel}
          onOlder={() => void loadOlder()} onAct={setAct} onChanged={changed} />
      ) : (
        <>
          <div className={messages.length === 0 ? styles.emptyMessages : undefined}>
            <MessageList chat={chat} messages={messages} hasMore={hasMore}
              onOlder={() => void loadOlder()} onReply={setReplyTo} onAct={setAct} onChanged={changed} />
          </div>
          <Composer chat={chat} replyTo={replyTo} onClearReply={() => setReplyTo(null)}
            pollsEvents={overview?.tools.polls_events}
            slow={overview?.slow_modes.find((mode) => mode.channel_id === 0)} onSent={changed} />
        </>
      )}
    </>
  ));

  return (
    <main style={{ padding: club ? 20 : 12, maxWidth: club ? 1120 : 1000, margin: "auto" }}>
      <FloatingButtons topOnly />
      <p className={layout.backRow}><Link href="/groups">← All group chats</Link></p>
      {error && <p role="alert">{error}</p>}
      {toolsError && chat && <p style={quiet}>{toolsError}{" "}
        <button type="button" onClick={changed}>try again</button></p>}
      {!chat && !error && <p>Loading…</p>}
      {!chat && error && <p>If an admin decided this, you can <Link href="/groups">start a chat of your own</Link>.</p>}
      {chat && (club && !announce ? (
        <ClubRoom chat={chat} postId={postId} about={about} onToggleAbout={toggleAbout}>
          {content}
        </ClubRoom>
      ) : (
        <section className={`${styles.sheet} ${layout.chatSheet} ${layout.room}`}>
          <h1 className="keep-case" style={{ marginBottom: 4 }}>{chat.name}</h1>
          <p className={`${styles.row} ${layout.chatMeta}`} style={{ ...quiet, marginTop: 0 }}>
            <span>{announce && "announcements · "}{count.toLocaleString("en-US")} {count === 1 ? "person" : "people"} · not end-to-end encrypted</span>
            <button type="button" aria-expanded={about} onClick={toggleAbout}>
              {about ? "Back to messages" : "People, rules and log"}
            </button>
          </p>
          {announce ? content : <>
          <div className={`${styles.tabs} ${layout.chatTabs}`} role="tablist" aria-label="group chat">
            {tabs.map(({ key, label }, index) => (
              <button
                key={key}
                ref={(node) => { buttons.current[index] = node; }}
                type="button"
                role="tab"
                id={`${tabId}-${key}`}
                aria-controls={`${tabId}-${key}-panel`}
                aria-selected={selected === index}
                tabIndex={selected === index ? 0 : -1}
                onClick={() => select(index)}
                onKeyDown={(event) => navigate(event, index)}
              >
                {label}
              </button>
            ))}
          </div>
          {tabs.map(({ key }, index) => (
            <div key={key} role="tabpanel" hidden={selected !== index}
              id={`${tabId}-${key}-panel`} aria-labelledby={`${tabId}-${key}`}
              tabIndex={0}>
              {selected === index && (
                about || key === "chat" ? content :
                key === "month" ? (
                  <ThisMonth key={chatId} chatId={chatId} role={chat.my_role}>
                    {content}
                  </ThisMonth>
                ) : <BoardList key={chatId} chatId={chatId} />
              )}
            </div>
          ))}
          </>}
        </section>
      ))}
      {chat && act && <ActDialog chat={chat} act={act} onClose={() => setAct(null)} onDone={changed} />}
    </main>
  );
}
