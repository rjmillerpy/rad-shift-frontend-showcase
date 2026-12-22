"use client";
import { useState } from "react";
import Link from "next/link";
import FloatingButtons from "@/components/FloatingButtons";
import AboutChat from "@/components/groups/AboutChat";
import ActDialog, { type Act } from "@/components/groups/ActDialog";
import Composer from "@/components/groups/Composer";
import MessageList from "@/components/groups/MessageList";
import ClubRoom from "@/components/learning/ClubRoom";
import { quiet } from "@/components/groups/styles";
import { useChat } from "@/hooks/useChat";
import type { ChatMessage } from "@/types/group";

export default function ChatRoom({ chatId }: Readonly<{ chatId: number }>) {
  const { chat, messages, hasMore, error, refresh, loadOlder } = useChat(chatId);
  const [about, setAbout] = useState(false);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [act, setAct] = useState<Act | null>(null);
  const changed = () => void refresh();
  const toggleAbout = () => setAbout((on) => !on);
  const postId = chat?.club_post_id;
  const club = typeof postId === "number";
  const content = chat && (about ? (
    <AboutChat chat={chat} onAct={setAct} onChanged={changed} />
  ) : (
    <>
      {chat.older_messages_waiting && <p role="status" style={quiet}>Older messages are hidden: not everyone who came back agreed to show them.</p>}
      <MessageList chat={chat} messages={messages} hasMore={hasMore} onOlder={() => void loadOlder()} onReply={setReplyTo} onAct={setAct} onChanged={changed} />
      <Composer chat={chat} replyTo={replyTo} onClearReply={() => setReplyTo(null)} onSent={changed} />
    </>
  ));

  return (
    <main style={{ padding: 20, maxWidth: club ? 1120 : 760, margin: "auto" }}>
      <FloatingButtons topOnly />
      <p><Link href="/groups">← All group chats</Link></p>
      {error && <p role="alert">{error}</p>}
      {!chat && !error && <p>Loading…</p>}
      {!chat && error && <p>If an admin decided this, you can <Link href="/groups">start a chat of your own</Link>.</p>}
      {chat && (club ? (
        <ClubRoom chat={chat} postId={postId} about={about} onToggleAbout={toggleAbout}>
          {content}
        </ClubRoom>
      ) : (
        <>
          <h1 className="keep-case" style={{ marginBottom: 4 }}>{chat.name}</h1>
          <p style={{ ...quiet, marginTop: 0 }}>
            {chat.members.length} {chat.members.length === 1 ? "person" : "people"} · not end-to-end encrypted{" "}
            <button type="button" aria-expanded={about} onClick={toggleAbout}>{about ? "Back to messages" : "People, rules and log"}</button>
          </p>
          {content}
        </>
      ))}
      {chat && act && <ActDialog chat={chat} act={act} onClose={() => setAct(null)} onDone={changed} />}
    </main>
  );
}
