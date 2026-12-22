"use client";
import { useState } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { useList } from "@/hooks/useList";
import { when } from "@/lib/dates";
import ReportButton from "@/components/ReportButton";
import { isAdmin, outranks, type Chat, type InviteLink, type Member } from "@/types/group";
import type { Act } from "./ActDialog";
import { splitNames } from "./NewChatForm";
import { linkButton, plainList, quiet, row } from "./styles";

type Props = { chat: Chat; onAct: (act: Act) => void; run: (call: () => Promise<unknown>, done?: string) => void };

function Person({ chat, member: m, onAct, run }: Readonly<Props & { member: Member }>) {
  const me = m.username === chat.my_username;
  const owner = chat.my_role === "owner";
  const path = `/groups/${chat.id}/members/${encodeURIComponent(m.username)}`;
  const setRole = (role: string) => run(() => api.put(`${path}/role`, { role }));
  const button = (label: string, onClick: () => void) => <button type="button" style={linkButton} onClick={onClick}>{label}</button>;
  return (
    <li style={{ padding: "6px 0", borderBottom: "1px solid #eee" }} aria-label={m.username}>
      <Link className="keep-case" href={`/profile/${encodeURIComponent(m.username)}`}>{m.username}</Link>
      {m.role !== "member" && <strong> · {m.role}</strong>}
      {m.muted_until !== null && m.muted_until * 1000 > Date.now() && <span style={quiet}> · muted until {when(m.muted_until)}</span>}
      {!me && (
        <div>
          {outranks(chat.my_role, m.role) && (
            <>
              {m.muted_until !== null && m.muted_until * 1000 > Date.now()
                ? button("Unmute", () => run(() => api.delete(`/groups/${chat.id}/mutes/${encodeURIComponent(m.username)}`)))
                : button("Mute", () => onAct({ kind: "mute", username: m.username }))}
              {button("Remove or ban", () => onAct({ kind: "ban", username: m.username }))}
            </>
          )}
          {owner && m.role === "member" && button("Make admin", () => setRole("admin"))}
          {owner && m.role === "admin" && button("Take admin away", () => setRole("member"))}
          {owner && button("Make owner", () => {
            if (window.confirm(`Hand ${chat.name} over to ${m.username}? You'll be an admin.`)) setRole("owner");
          })}
          {chat.votes_open_to_members && m.role === "admin" && button("Start a vote to remove as admin", () =>
            run(() => api.post(`/groups/${chat.id}/votes`, { kind: "remove_admin", username: m.username }), "The vote is open for 3 days."))}
          <ReportButton endpoint={`${path}/report`} subject={m.username} />
        </div>
      )}
    </li>
  );
}

function Links({ chat }: Readonly<{ chat: Chat }>) {
  const { items, error, run } = useList<InviteLink>(`/groups/${chat.id}/links`, "links");
  const url = (link: InviteLink) => `${window.location.origin}/groups/join/${link.token}`;
  return (
    <details>
      <summary>Invite links</summary>
      <p style={quiet}>Anyone with a link can join, after accepting the rules. Links stop working after 7 days.</p>
      <ul style={plainList}>
        {items?.map((link) => (
          <li key={link.id}>
            <input readOnly aria-label="Invite link" value={url(link)} onFocus={(e) => e.target.select()} style={{ width: "100%" }} />
            <span style={quiet}>Used {link.uses} of {link.max_uses} · until {when(link.expires_at)}</span>{" "}
            <button type="button" style={linkButton} onClick={() => void run(() => api.delete(`/groups/${chat.id}/links/${link.id}`))}>Turn off</button>
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => void run(() => api.post(`/groups/${chat.id}/links`, {}))}>Make a link</button>
      {error && <p role="alert">{error}</p>}
    </details>
  );
}

export default function PeoplePanel(props: Readonly<Props>) {
  const { chat, run } = props;
  const [names, setNames] = useState("");
  const invite = () => {
    const usernames = splitNames(names);
    if (!usernames.length) return;
    run(() => api.post(`/groups/${chat.id}/invitations`, { usernames }), "Invited. They choose whether to join.");
    setNames("");
  };
  return (
    <>
      <form style={row} onSubmit={(e) => { e.preventDefault(); invite(); }}>
        <input aria-label="Invite people (usernames)" placeholder="Usernames to invite" value={names} onChange={(e) => setNames(e.target.value)} />
        <button type="submit" disabled={!names.trim()}>Invite</button>
      </form>
      {isAdmin(chat.my_role) && <Links chat={chat} />}
      <ul style={plainList}>{chat.members.map((m) => <Person key={m.username} {...props} member={m} />)}</ul>
    </>
  );
}
