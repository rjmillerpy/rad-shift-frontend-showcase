"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import { when } from "@/lib/dates";
import { useAuth } from "@/hooks/useAuth";
import DecisionCard, { type Decision } from "./DecisionCard";

type Standing = { banned: boolean; suspended_until: number | null; decisions: Decision[] };

/** Everything moderators decided about you. Suspended and banned accounts can still open this, and appeal. */
export default function StandingPage() {
  const { logout } = useAuth();
  const [standing, setStanding] = useState<Standing | null>(null);
  const [error, setError] = useState("");
  const load = useCallback(async () => {
    try {
      const res = await api.get("/moderation/mine");
      setStanding(res.data);
    } catch (e) {
      setError(errorDetail(e, "Couldn't load this page"));
    }
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  const stopped = standing !== null && (standing.banned || standing.suspended_until !== null);
  return (
    <main style={{ padding: 20, maxWidth: 640, margin: "auto" }}>
      <h1>Decisions about you</h1>
      {error && <p role="alert">{error}</p>}
      {!standing && !error && <p>Loading…</p>}
      {standing?.banned && <p role="alert">Your account is banned. You can appeal below, and can&apos;t use the rest of the site.</p>}
      {standing && !standing.banned && standing.suspended_until !== null && (
        <p role="alert">Your account is suspended until {when(standing.suspended_until)}. What you&apos;ve posted stays up, and you can appeal below.</p>
      )}
      {standing?.decisions.length === 0 && <p>No moderator has made a decision about you.</p>}
      <ul style={{ listStyle: "none", padding: 0 }}>
        {standing?.decisions.map((d) => <DecisionCard key={d.id} decision={d} onAppealed={() => void load()} />)}
      </ul>
      <p>
        <Link href="/rules">The rules</Link> · <Link href="/transparency">How moderation is used</Link>
        {!stopped && <> · <Link href="/">Back to RadShift</Link></>}
      </p>
      {stopped && <button type="button" onClick={() => { logout(); window.location.href = "/login"; }}>Log out</button>}
    </main>
  );
}
