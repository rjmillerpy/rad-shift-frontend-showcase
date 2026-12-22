"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";

/**
 * Buttons for someone else's profile: message them, block or unblock.
 * Blocking asks once more first, since it also ends follows both ways.
 */
export default function PersonActions({ username }: { username: string }) {
  const [blocked, setBlocked] = useState<boolean | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const path = `/blocks/${encodeURIComponent(username)}`;

  useEffect(() => {
    void (async () => {
      try {
        const res = await api.get("/blocks");
        const list: { username: string }[] = res?.data?.blocks ?? [];
        setBlocked(list.some((b) => b.username === username));
      } catch {
        setBlocked(false);
      }
    })();
  }, [username]);

  const block = async () => {
    try {
      await api.post(path);
      setBlocked(true);
      setConfirming(false);
    } catch (e) {
      setError(errorDetail(e, "Couldn't block"));
    }
  };

  const unblock = async () => {
    try {
      await api.delete(path);
      setBlocked(false);
    } catch (e) {
      setError(errorDetail(e, "Couldn't unblock"));
    }
  };

  if (blocked === null) return null;
  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap", margin: "8px 0" }}>
      {!blocked && <Link href={`/messages?to=${encodeURIComponent(username)}`}>Message</Link>}
      {blocked ? (
        <>
          <span>You blocked <span className="keep-case">{username}</span>.</span>
          <button onClick={() => void unblock()}>Unblock</button>
        </>
      ) : confirming ? (
        <>
          <span>Block <span className="keep-case">{username}</span>? You&apos;ll stop seeing each other, and follows end.</span>
          <button onClick={() => void block()}>Yes, block</button>
          <button onClick={() => setConfirming(false)}>Cancel</button>
        </>
      ) : (
        <button onClick={() => setConfirming(true)}>Block</button>
      )}
      {error && <span role="alert">{error}</span>}
    </div>
  );
}
