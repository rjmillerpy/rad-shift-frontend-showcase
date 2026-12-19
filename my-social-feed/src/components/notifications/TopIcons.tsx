"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Surface } from "@/components/softtouch/Surface";
import { IconCap } from "@/components/softtouch/IconCap";
import { Icon, type IconName } from "@/components/softtouch/Icon";
import api from "@/lib/api";
import { useLiveEvents } from "@/hooks/useLiveEvents";
import type { Conversation } from "@/types/dm";
import type { ChatSummary } from "@/types/group";

interface NetworkKeyProps {
  item: "messages" | "groups" | "notifications";
  icon: IconName;
  caption: string;
  label: string;
  count: number;
  pathname: string;
}

function NetworkKey({
  item,
  icon,
  caption,
  label,
  count,
  pathname,
}: NetworkKeyProps) {
  const href = `/${item}`;
  const selected = pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Surface
      as={Link}
      href={href}
      surfaceRole="key"
      className="st-shell-key navkey"
      data-shell-item={item}
      aria-label={label}
      title={label}
      aria-current={selected ? "page" : undefined}
      pressed={selected}
    >
      <IconCap>
        <Icon name={icon} />
      </IconCap>

      <span className="st-shell-caption" aria-hidden="true">
        {caption}
      </span>

      {count > 0 && (
        <span className="led coral" aria-hidden="true">
          <span className="st-unread-count">
            {count > 99 ? "99+" : count}
          </span>
        </span>
      )}
    </Surface>
  );
}

/** The messages, group chats and notification keys, kept current live. */
export default function TopIcons() {
  const pathname = usePathname?.() ?? "/"; // page tests mock next/navigation without it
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

      setGroups(
        chats.filter((c) => c.unread > 0 && c.notify === "all").length +
          (res?.data?.invitations?.length ?? 0),
      );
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

    if (event.type.startsWith("group") || event.kind === "chat_invite") {
      void refreshGroups();
    }
  });

  const notesLabel = notes
    ? `Notifications, ${notes} unread`
    : "Notifications";

  const dmsLabel = dms
    ? `Messages, ${dms} unread`
    : "Messages";

  const groupsLabel = groups
    ? `Group chats, ${groups} with something new`
    : "Group chats";

  return (
    <>
      <NetworkKey
        item="messages"
        icon="mail"
        caption="Messages"
        label={dmsLabel}
        count={dms}
        pathname={pathname}
      />

      <NetworkKey
        item="groups"
        icon="people"
        caption="Group chats"
        label={groupsLabel}
        count={groups}
        pathname={pathname}
      />

      <NetworkKey
        item="notifications"
        icon="bell"
        caption="Notifications"
        label={notesLabel}
        count={notes}
        pathname={pathname}
      />
    </>
  );
}
