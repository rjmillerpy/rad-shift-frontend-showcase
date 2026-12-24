"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { useList } from "@/hooks/useList";
import { when } from "@/lib/dates";
import { errorDetail } from "@/lib/apiError";
import ReportButton from "@/components/ReportButton";
import { isAdmin, outranks, type Chat, type InviteLink, type Member, type MemberPage } from "@/types/group";
import type { Act } from "./ActDialog";
import { splitNames } from "./NewChatForm";
import { linkButton, plainList, quiet, row } from "./styles";
import PosterControl from "./PosterControl";
import layout from "./chatLayout.module.css";

type Props = { chat: Chat; onAct: (act: Act) => void; run: (call: () => Promise<unknown>, done?: string) => void };
type PersonProps = Props & {
  member: Member;
  onPoster: (username: string, on: boolean) => void;
};

function Person({ chat, member: m, onAct, run, onPoster }: Readonly<PersonProps>) {
  const me = m.username === chat.my_username;
  const owner = chat.my_role === "owner";
  const path = `/groups/${chat.id}/members/${encodeURIComponent(m.username)}`;
  const setRole = (role: string) => run(() => api.put(`${path}/role`, { role }));
  const button = (label: string, onClick: () => void) => <button type="button" style={linkButton} onClick={onClick}>{label}</button>;
  return (
    <li style={{ padding: "6px 0", borderBottom: "1px solid #eee" }} aria-label={m.username}>
      <Link className="keep-case" href={`/profile/${encodeURIComponent(m.username)}`}>{m.username}</Link>
      {m.role !== "member" && <strong> · {m.role}</strong>}
      {chat.kind === "announce" && m.poster && <span className={layout.poster}>poster</span>}
      {m.muted_until !== null && m.muted_until * 1000 > Date.now() && <span style={quiet}> · muted until {when(m.muted_until)}</span>}
      {owner && chat.kind === "announce" &&
        <PosterControl chat={chat} member={m}
          onSaved={(on) => onPoster(m.username, on)} />}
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

function Directory(props: Readonly<Props>) {
  const { chat, run } = props;
  const large = (chat.member_count ?? chat.members.length) > chat.members.length;
  const [input, setInput] = useState("");
  const [query, setQuery] = useState<string | null>(null);
  const [after, setAfter] = useState<string | null>(null);
  const [previous, setPrevious] = useState<Array<string | null>>([]);
  const [page, setPage] = useState<MemberPage | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [changes, setChanges] = useState<Record<string, boolean>>({});
  const heading = useRef<HTMLHeadingElement>(null);
  const turn = useRef(0);

  useEffect(() => { setChanges({}); }, [chat.members]);

  useEffect(() => {
    if (!large || query === null) return;
    const mine = ++turn.current;
    setBusy(true);
    setError("");
    setPage(null);
    void (async () => {
      try {
        const { data } = await api.get<MemberPage>(`/groups/${chat.id}/members`, {
          params: { q: query, ...(after !== null && { after }) },
        });
        if (mine === turn.current) setPage(data);
      } catch (e) {
        if (mine === turn.current)
          setError(errorDetail(e, "couldn’t find people."));
      } finally {
        if (mine === turn.current) setBusy(false);
      }
    })();
    return () => { ++turn.current; };
  }, [chat.id, large, query, after, attempt]);

  function search(value: string | null) {
    setQuery(value);
    setAfter(null);
    setPrevious([]);
    setPage(null);
    setError("");
    setBusy(value !== null);
    setAttempt((n) => n + 1);
    heading.current?.focus();
  }

  function onPoster(username: string, on: boolean) {
    setChanges((old) => ({ ...old, [username]: on }));
    setPage((old) => old && ({ ...old, members: old.members.map((m) =>
      m.username === username ? { ...m, poster: on } : m) }));
    run(async () => undefined, on ? "posting access given." : "posting access removed.");
  }

  const searching = large && query !== null;
  const people = searching ? page?.members ?? [] : chat.members;
  return <>
    {large && <form className={layout.search} onSubmit={(e) => {
      e.preventDefault();
      search(input.trim().replace(/^@/, ""));
    }}>
      <label>find someone
        <input type="search" value={input} placeholder="username"
          onChange={(e) => setInput(e.target.value)} />
      </label>
      <div style={row}>
        <button type="submit">search</button>
        {searching && <button type="button" onClick={() => {
          setInput("");
          search(null);
        }}>clear search</button>}
      </div>
      <small>leave it blank to see everyone.</small>
    </form>}
    <h3 ref={heading} tabIndex={-1}>
      {searching ? `results · page ${previous.length + 1}` : "people"}
    </h3>
    {large && !searching && <p style={quiet}>showing some of {chat.member_count} people.</p>}
    {searching && busy && <p role="status">looking…</p>}
    {searching && error && <p role="alert">{error}{" "}
      <button type="button" onClick={() => setAttempt((n) => n + 1)}>try again</button></p>}
    {searching && page && !people.length && <p role="status">no matches.</p>}
    <ul style={plainList}>
      {people.map((m) => <Person key={m.username} {...props} onPoster={onPoster}
        member={{ ...m, poster: Object.prototype.hasOwnProperty.call(changes, m.username)
          ? changes[m.username] : m.poster }} />)}
    </ul>
    {searching && <div style={row}>
      {previous.length > 0 && <button type="button" disabled={busy} onClick={() => {
        setAfter(previous[previous.length - 1]);
        setPrevious(previous.slice(0, -1));
        heading.current?.focus();
      }}>previous page</button>}
      {page?.next != null && <button type="button" disabled={busy} onClick={() => {
        setPrevious([...previous, after]);
        setAfter(page.next);
        heading.current?.focus();
      }}>next page</button>}
    </div>}
  </>;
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
      <Directory key={chat.id} {...props} />
    </>
  );
}
