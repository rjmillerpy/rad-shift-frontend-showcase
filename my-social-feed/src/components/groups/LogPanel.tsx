"use client";
import { useList } from "@/hooks/useList";
import { when } from "@/lib/dates";
import type { LogEntry } from "@/types/group";
import { plainList, quiet } from "./styles";

// What each logged action reads as (backend app/groups/*.py, log_action).
const WORDS: Record<string, string> = {
  poster: "gave posting access to",
  poster_off: "took posting access away from",
  tools: "changed the chat tools",
  add_channel: "added a channel",
  rename_channel: "renamed a channel",
  archive_channel: "archived a channel",
  restore_channel: "restored a channel",
  slow_mode: "set slow mode",
  slow_mode_off: "turned off slow mode",
  pin: "pinned a message",
  unpin: "unpinned a message",
  close_thread: "closed a thread",
  reopen_thread: "reopened a thread",
  ban: "banned", remove_member: "removed", unban: "lifted the ban on", confirm_permanent_ban: "agreed to a permanent ban of",
  mute: "muted", unmute: "unmuted", remove_message: "removed a message by", restore_message: "put back a message by",
  make_owner: "handed the chat to", make_member: "took the admin role from", change_rules: "changed the rules", rename: "renamed the chat",
  make_admin: "made an admin of",
  vote_overturn_ban: "voted to lift the ban on", vote_remove_admin: "voted to remove as admin",
  pause_bans: "paused the ban power of", resume_bans: "gave the ban power back to",
  moderators_remove_message: "removed a message by", moderators_ban: "banned", moderators_remove_admin: "took the admin role from",
};

function who(entry: LogEntry): string {
  if (entry.actor) return entry.actor;
  if (entry.action.startsWith("vote_")) return "Members";
  return entry.action.startsWith("moderators_") || entry.action.endsWith("_bans") ? "RadShift" : "Someone who left";
}

function sentence(entry: LogEntry): string {
  // The owner left, and the longest-serving admin took over.
  if (entry.action === "new_owner") return `${entry.target ?? "Someone"} became the owner`;
  return [who(entry), WORDS[entry.action] ?? entry.action.replaceAll("_", " "), entry.target].filter(Boolean).join(" ");
}

/** Everything the admins did, open to everyone in the chat. */
export default function LogPanel({ chatId }: Readonly<{ chatId: number }>) {
  const { items, error } = useList<LogEntry>(`/groups/${chatId}/log`, "actions");
  return (
    <>
      <p style={quiet}>Everything admins do here is listed, for every member to see.</p>
      {error && <p role="alert">{error}</p>}
      {items?.length === 0 && <p>Nothing so far.</p>}
      <ul style={plainList}>
        {items?.map((entry) => (
          <li key={entry.id} style={{ padding: "6px 0", borderBottom: "1px solid #eee" }}>
            {sentence(entry)}
            {entry.detail && ` (${entry.detail})`}
            <div style={quiet}>{entry.rule && <>{entry.rule} · </>}{when(entry.created_at)}</div>
          </li>
        ))}
      </ul>
    </>
  );
}
