"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import api from "@/lib/api";
import FloatingButtons from "@/components/FloatingButtons";
import NotificationSettings from "./NotificationSettings";
import { ago } from "./ago";
import { useLiveEvents } from "@/hooks/useLiveEvents";
import type { NotificationGroup } from "@/types/notification";

function who(group: NotificationGroup): React.ReactNode {
  const [first, second] = group.actors;
  const others = group.actor_count - (second ? 2 : 1);
  const link = (name: string) => <Link href={`/profile/${encodeURIComponent(name)}`}>{name}</Link>;
  if (second && others <= 0) return <>{link(first)} and {link(second)}</>;
  if (others > 0) return <>{link(first)} and {others + (second ? 1 : 0)} others</>;
  return link(first);
}

const VERBS: Record<NotificationGroup["kind"], string> = {
  like: "liked your post",
  repost: "reposted your post",
  reply: "replied to your post",
  follow: "followed you",
  message_request: "sent you a message request",
};

function target(group: NotificationGroup): string | null {
  if (group.kind === "message_request") return "/messages?tab=requests";
  if (group.post_id) return `/post/${group.post_id}`;
  return null;
}

export default function NotificationsPage() {
  const [groups, setGroups] = useState<NotificationGroup[] | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const res = await api.get("/notifications");
      setGroups(res.data.groups);
      if (res.data.unread > 0) await api.post("/notifications/read");
    } catch {
      setError("Couldn't load notifications.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);
  useLiveEvents(["notification"], () => void load());

  return (
    <main style={{ padding: 20, maxWidth: 600, margin: "auto" }}>
      <FloatingButtons />
      <h1>Notifications</h1>
      <p style={{ color: "#555", marginTop: 0 }}>Quiet by default: nothing here buzzes your phone or emails you.</p>
      {error && <p role="alert">{error}</p>}
      {groups === null && !error && <p>Loading…</p>}
      {groups?.length === 0 && <p>Nothing yet.</p>}
      <ul style={{ listStyle: "none", padding: 0 }}>
        {groups?.map((group) => {
          const href = target(group);
          return (
            <li
              key={`${group.kind}-${group.post_id}-${group.latest_at}-${group.actors.join()}`}
              style={{ padding: "10px 0", borderBottom: "1px solid #eee", fontWeight: group.unread ? 600 : 400 }}
            >
              {who(group)} {href ? <Link href={href}>{VERBS[group.kind]}</Link> : VERBS[group.kind]}
              <span style={{ color: "#666", fontWeight: 400 }}> · {ago(group.latest_at)}</span>
            </li>
          );
        })}
      </ul>
      <NotificationSettings />
      <p><Link href="/settings/blocked">Blocked accounts</Link></p>
    </main>
  );
}
