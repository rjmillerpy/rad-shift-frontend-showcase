"use client";
import { useEffect, useState } from "react";
import api from "@/lib/api";
import { NOTIFICATION_KINDS, type NotificationKind } from "@/types/notification";

const LABELS: Record<NotificationKind, string> = {
  like: "Likes",
  repost: "Reposts",
  reaction: "Reactions",
  reply: "Replies",
  follow: "New followers",
  message_request: "Message requests",
  chat_invite: "Group chat invitations",
  chat_mention: "Mentions in group chats",
  chat_event: "changes to events i answered",
};

/** Turn each kind of notification on or off. */
export default function NotificationSettings() {
  const [off, setOff] = useState<NotificationKind[] | null>(null);
  const [status, setStatus] = useState("");

  useEffect(() => {
    void (async () => {
      try {
        const res = await api.get("/notifications/settings");
        setOff(res?.data?.off ?? []);
      } catch {
        setOff([]);
      }
    })();
  }, []);

  const toggle = async (kind: NotificationKind) => {
    if (!off) return;
    const before = off;
    const next = off.includes(kind) ? off.filter((k) => k !== kind) : [...off, kind];
    setOff(next);
    try {
      await api.put("/notifications/settings", { off: next });
      setStatus("Saved");
    } catch {
      setOff(before);
      setStatus("Couldn't save");
    }
  };

  return (
    <fieldset style={{ marginTop: 24 }}>
      <legend>Tell me about</legend>
      {NOTIFICATION_KINDS.map((kind) => (
        <label key={kind} style={{ display: "block", padding: "4px 0" }}>
          <input type="checkbox" checked={off ? !off.includes(kind) : true} disabled={!off} onChange={() => void toggle(kind)} />{" "}
          {LABELS[kind]}
        </label>
      ))}
      <span role="status" style={{ color: "#555" }}>{status}</span>
    </fieldset>
  );
}
