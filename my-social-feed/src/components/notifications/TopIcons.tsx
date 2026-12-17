"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { useLiveEvents } from "@/hooks/useLiveEvents";
import type { Conversation } from "@/types/dm";
import type { ChatSummary } from "@/types/group";

const iconStyle: React.CSSProperties = {
  position: "relative",
  width: 40,
  height: 40,
  borderRadius: "50%",
  background: "#fff",
  border: "1px solid #ccc",
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  textDecoration: "none",
  fontSize: 18,
  boxShadow: "0 2px 6px rgba(0,0,0,0.15)",
};

const badgeStyle: React.CSSProperties = {
  position: "absolute",
  top: -4,
  right: -4,
  minWidth: 18,
  height: 18,
  padding: "0 4px",
  borderRadius: 9,
  background: "#c0392b",
  color: "#fff",
  fontSize: 11,
  fontWeight: 700,
  lineHeight: "18px",
  textAlign: "center",
};

function Badge({ count }: { count: number }) {
  if (count <= 0) return null;
  return <span style={badgeStyle} aria-hidden="true">{count > 99 ? "99+" : count}</span>;
}

/** The bell, the messages and the group chats icon beside your profile picture, kept current live. */
export default function TopIcons() {
  const [notes, setNotes] = useState(0);
  const [dms, setDms] = useState(0);
  const [groups, setGroups] = useState(0);

  const refreshNotes = useCallback(async () => {
    try {
      const res = await api.get("/notifications/unread");
      setNotes(Number(res?.data?.unread ?? 0));
    } catch {
      /* the bell just stays as it was */
    }
  }, []);

  const refreshDms = useCallback(async () => {
    try {
      const res = await api.get("/dm/conversations");
      const list: Conversation[] = res?.data?.conversations ?? [];
      setDms(list.reduce((n, c) => n + (c.unread > 0 ? 1 : 0), 0));
    } catch {
      /* as above */
    }
  }, []);

  // Chats set to "every message" with something new, and invitations waiting.
  const refreshGroups = useCallback(async () => {
    try {
      const res = await api.get("/groups");
      const chats: ChatSummary[] = res?.data?.chats ?? [];
      setGroups(chats.filter((c) => c.unread > 0 && c.notify === "all").length + (res?.data?.invitations?.length ?? 0));
    } catch {
      /* as above */
    }
  }, []);

  useEffect(() => {
    void refreshNotes();
    void refreshDms();
    void refreshGroups();
  }, [refreshNotes, refreshDms, refreshGroups]);

  useLiveEvents(["notification", "dm", "group", "group_read"], (event) => {
    if (event.type === "dm") void refreshDms();
    if (event.type === "notification") void refreshNotes();
    if (event.type.startsWith("group") || event.kind === "chat_invite") void refreshGroups();
  });

  const notesLabel = notes ? `Notifications, ${notes} unread` : "Notifications";
  const dmsLabel = dms ? `Messages, ${dms} unread` : "Messages";
  const groupsLabel = groups ? `Group chats, ${groups} with something new` : "Group chats";
  return (
    <div style={{ position: "fixed", top: 20, right: 72, display: "flex", gap: 8, zIndex: 1001 }}>
      <Link href="/groups" aria-label={groupsLabel} title={groupsLabel} style={iconStyle}>
        👥<Badge count={groups} />
      </Link>
      <Link href="/messages" aria-label={dmsLabel} title={dmsLabel} style={iconStyle}>
        ✉️<Badge count={dms} />
      </Link>
      <Link href="/notifications" aria-label={notesLabel} title={notesLabel} style={iconStyle}>
        🔔<Badge count={notes} />
      </Link>
    </div>
  );
}
