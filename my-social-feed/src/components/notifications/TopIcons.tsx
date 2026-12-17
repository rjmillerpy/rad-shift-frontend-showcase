"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { useLiveEvents } from "@/hooks/useLiveEvents";
import type { Conversation } from "@/types/dm";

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

/** The bell and the messages icon beside your profile picture, kept current live. */
export default function TopIcons() {
  const [notes, setNotes] = useState(0);
  const [dms, setDms] = useState(0);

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

  useEffect(() => {
    void refreshNotes();
    void refreshDms();
  }, [refreshNotes, refreshDms]);

  useLiveEvents(["notification", "dm"], (event) => {
    if (event.type === "notification") void refreshNotes();
    else void refreshDms();
  });

  const notesLabel = notes ? `Notifications, ${notes} unread` : "Notifications";
  const dmsLabel = dms ? `Messages, ${dms} unread` : "Messages";
  return (
    <div style={{ position: "fixed", top: 20, right: 72, display: "flex", gap: 8, zIndex: 1001 }}>
      <Link href="/messages" aria-label={dmsLabel} title={dmsLabel} style={iconStyle}>
        ✉️<Badge count={dms} />
      </Link>
      <Link href="/notifications" aria-label={notesLabel} title={notesLabel} style={iconStyle}>
        🔔<Badge count={notes} />
      </Link>
    </div>
  );
}
