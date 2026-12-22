"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import api from "@/lib/api";
import FloatingButtons from "@/components/FloatingButtons";

type Blocked = { username: string; blocked_at: number };

export default function BlockedPage() {
  const [blocks, setBlocks] = useState<Blocked[] | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const res = await api.get("/blocks");
        setBlocks(res.data.blocks);
      } catch {
        setBlocks([]);
      }
    })();
  }, []);

  const unblock = async (username: string) => {
    await api.delete(`/blocks/${encodeURIComponent(username)}`);
    setBlocks((prev) => prev?.filter((b) => b.username !== username) ?? null);
  };

  return (
    <main style={{ padding: 20, maxWidth: 600, margin: "auto" }}>
      <FloatingButtons />
      <h1>Blocked accounts</h1>
      <p style={{ color: "var(--muted)" }}>
        You and they don&apos;t see each other&apos;s posts, stories or messages, and neither can follow the other.
        They aren&apos;t told.
      </p>
      {blocks === null && <p>Loading…</p>}
      {blocks?.length === 0 && <p>You haven&apos;t blocked anyone.</p>}
      <ul style={{ listStyle: "none", padding: 0 }}>
        {blocks?.map((b) => (
          <li key={b.username} style={{ display: "flex", justifyContent: "space-between", padding: "8px 0", borderBottom: "1px solid #eee" }}>
            <Link className="keep-case" href={`/profile/${encodeURIComponent(b.username)}`}>{b.username}</Link>
            <button onClick={() => void unblock(b.username)}>Unblock <span className="keep-case">{b.username}</span></button>
          </li>
        ))}
      </ul>
    </main>
  );
}
