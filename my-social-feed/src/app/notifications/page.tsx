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

  const link = (name: string) => (
    <Link
      className="keep-case"
      href={`/profile/${encodeURIComponent(name)}`}
    >
      {name}
    </Link>
  );

  if (second && others <= 0) {
    return <>{link(first)} and {link(second)}</>;
  }

  if (others > 0) {
    return <>{link(first)} and {others + (second ? 1 : 0)} others</>;
  }

  return link(first);
}

const VERBS = {
  like: "liked your post",
  reaction: "reacted to ur post",
  repost: "reposted your post",
  reply: "replied to your post",
  follow: "followed you",
  message_request: "sent you a message request",
  chat_invite: "invited you to a group chat",
  chat_mention: "mentioned you in a group chat",
} as const;

function Line({ group }: Readonly<{ group: NotificationGroup }>) {
  const chat = group.group_chat_name;

  if (group.kind === "chat_event") {
    return (
      <Link href={group.group_chat_id == null ? "/groups" : `/groups/${group.group_chat_id}`}
        style={{ display: "inline-flex", alignItems: "center", minHeight: 44 }}>
        an event you answered changed: check your answer
        {chat && <span className="keep-case">{" · "}{chat}</span>}
      </Link>
    );
  }

  if (group.kind === "moderation") {
    return (
      <Link href="/standing">
        A moderator made or reviewed a decision about you. See why, and appeal
      </Link>
    );
  }

  if (group.kind === "chat_action") {
    return (
      <Link href={`/groups/${group.group_chat_id}`}>
        An admin of {chat ? <span className="keep-case">{chat}</span> : "a group chat"}
        {" made a decision about you. See what and why"}
      </Link>
    );
  }

  const href = target(group);
  const [before, after] = VERBS[group.kind].split("a group chat");

  const words = chat && after !== undefined
    ? <>{before}<span className="keep-case">{chat}</span>{after}</>
    : VERBS[group.kind];

  return (
    <>
      {who(group)} {href ? <Link href={href}>{words}</Link> : words}
    </>
  );
}

function target(group: NotificationGroup): string | null {
  if (group.kind === "message_request") return "/messages?tab=requests";
  if (group.kind === "chat_invite") return "/groups";
  if (group.kind === "chat_mention") return `/groups/${group.group_chat_id}`;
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
      setError("");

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
      <p style={{ color: "var(--muted)", marginTop: 0 }}>
        Quiet by default: nothing here buzzes your phone or emails you.
      </p>

      {error && <p role="alert">{error}</p>}
      {groups === null && !error && <p>Loading…</p>}
      {groups?.length === 0 && <p>Nothing yet.</p>}

      <ul style={{ listStyle: "none", padding: 0 }}>
        {groups?.map((group) => (
          <li
            key={`${group.kind}-${group.post_id}-${group.group_chat_id}-${group.latest_at}-${group.actors.join()}`}
            style={{
              padding: "10px 0",
              borderBottom: "1px solid #eee",
              fontWeight: group.unread ? 600 : 400,
            }}
          >
            <Line group={group} />
            <span style={{ color: "var(--muted)", fontWeight: 400 }}>
              {" · "}{ago(group.latest_at)}
            </span>
          </li>
        ))}
      </ul>

      <NotificationSettings />

      <p>
        <Link href="/settings/blocked">Blocked accounts</Link> ·{" "}
        <Link href="/rules">The rules</Link> ·{" "}
        <Link href="/standing">Decisions about you</Link> ·{" "}
        <Link href="/transparency">How moderation is used</Link>
      </p>
    </main>
  );
}
