"use client";
import React, { useEffect, useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import type { TopFriend } from "@/types/profile";

/** The most Top Friends a profile shows (app/profile/constants.MAX_TOP_FRIENDS). */
export const MAX_TOP_FRIENDS = 8;
const SEARCH_DELAY_MS = 250;

type Props = Readonly<{
  friends: TopFriend[];
  onSaved: (friends: TopFriend[]) => void;
}>;

/** Pick up to eight people you follow, put them in order, and save. */
export default function TopFriendsEditor({ friends, onSaved }: Props) {
  const [chosen, setChosen] = useState<TopFriend[]>(friends);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<TopFriend[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => setChosen(friends), [friends]);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      api.get("/follow/me/following", { params: { q: query } })
        .then((res) => {
          if (cancelled) return;
          setResults(res.data.users ?? []);
          setHasMore(Boolean(res.data.has_more));
        })
        .catch((error) => { if (!cancelled) setMessage(errorDetail(error, "Couldn't load the people you follow.")); });
    }, SEARCH_DELAY_MS);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [query]);

  const chosenNames = new Set(chosen.map((friend) => friend.username));
  const full = chosen.length >= MAX_TOP_FRIENDS;

  const move = (index: number, step: -1 | 1) => {
    const target = index + step;
    if (target < 0 || target >= chosen.length) return;
    const next = [...chosen];
    [next[index], next[target]] = [next[target], next[index]];
    setChosen(next);
  };

  async function save() {
    setSaving(true);
    setMessage(null);
    try {
      const res = await api.put("/profile/me/top-friends", { usernames: chosen.map((friend) => friend.username) });
      onSaved(res.data.top_friends);
      setMessage("Top Friends saved.");
    } catch (error) {
      setMessage(errorDetail(error, "Couldn't save your Top Friends. Try again."));
    } finally {
      setSaving(false);
    }
  }

  return (
    <fieldset style={{ border: "1px solid #ccd", borderRadius: 8, padding: 12 }}>
      <legend style={{ fontWeight: 600 }}>Top Friends ({chosen.length}/{MAX_TOP_FRIENDS})</legend>
      {chosen.length === 0 ? (
        <p style={{ fontSize: 13, color: "var(--muted)", margin: 0 }}>None yet. Add people you follow below.</p>
      ) : (
        <ol aria-label="Your Top Friends" style={{ margin: 0, paddingLeft: 22 }}>
          {chosen.map((friend, index) => (
            <li key={friend.username} style={{ padding: "3px 0" }}>
              <span className="keep-case" style={{ display: "inline-block", minWidth: 120 }}>{friend.username}</span>
              <button type="button" onClick={() => move(index, -1)} disabled={index === 0} aria-label={`Move ${friend.username} up`}>↑</button>{" "}
              <button type="button" onClick={() => move(index, 1)} disabled={index === chosen.length - 1} aria-label={`Move ${friend.username} down`}>↓</button>{" "}
              <button type="button" onClick={() => setChosen(chosen.filter((f) => f.username !== friend.username))} aria-label={`Remove ${friend.username}`}>Remove</button>
            </li>
          ))}
        </ol>
      )}
      <label style={{ display: "block", marginTop: 12, fontSize: 14 }}>
        Find someone you follow:{" "}
        <input type="search" value={query} maxLength={80} onChange={(e) => setQuery(e.target.value)} placeholder="Start of a name" />
      </label>
      <ul aria-label="People you follow" style={{ listStyle: "none", margin: "8px 0 0", padding: 0, maxHeight: 180, overflowY: "auto" }}>
        {results.map((person) => (
          <li key={person.username} style={{ padding: "2px 0" }}>
            {chosenNames.has(person.username) ? (
              <span style={{ fontSize: 14, color: "var(--muted)" }}>✓ <span className="keep-case">{person.username}</span> (added)</span>
            ) : (
              <button type="button" disabled={full} onClick={() => setChosen([...chosen, person])} aria-label={`Add ${person.username}`}>
                + <span className="keep-case">{person.username}</span>
              </button>
            )}
          </li>
        ))}
        {results.length === 0 && <li style={{ fontSize: 13, color: "var(--muted)" }}>{query ? "Nobody you follow starts with that." : "You don't follow anyone yet."}</li>}
        {hasMore && <li style={{ fontSize: 12, color: "var(--muted)" }}>More match: type more of the name.</li>}
      </ul>
      <button type="button" onClick={() => void save()} disabled={saving} style={{ marginTop: 10 }}>
        {saving ? "Saving…" : "Save Top Friends"}
      </button>
      {message && <p role="status" style={{ fontSize: 13, margin: "8px 0 0" }}>{message}</p>}
    </fieldset>
  );
}
