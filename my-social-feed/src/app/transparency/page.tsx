"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import api from "@/lib/api";
import FloatingButtons from "@/components/FloatingButtons";

type Count = { label: string; count: number };
type Report = {
  days: number;
  actions: number;
  by_rule: Count[];
  by_action: Count[];
  appeals: number;
  appeals_waiting: number;
  appeals_overturned: number;
  appeals_by_same_moderator: number;
};

function Counts({ title, rows }: Readonly<{ title: string; rows: Count[] }>) {
  return (
    <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 24 }}>
      <caption style={{ textAlign: "left", fontWeight: 700, padding: "6px 0" }}>{title}</caption>
      <tbody>
        {rows.map((row) => (
          <tr key={row.label} style={{ borderBottom: "1px solid #eee" }}>
            <th scope="row" style={{ textAlign: "left", fontWeight: 400, padding: "6px 0" }}>{row.label}</th>
            <td style={{ textAlign: "right" }}>{row.count}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function TransparencyPage() {
  const [report, setReport] = useState<Report | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    void (async () => {
      try {
        const res = await api.get("/moderation/transparency");
        setReport(res.data);
      } catch {
        setFailed(true);
      }
    })();
  }, []);
  const decided = report ? report.appeals - report.appeals_waiting : 0;
  return (
    <main style={{ padding: 20, maxWidth: 640, margin: "auto" }}>
      <FloatingButtons />
      <h1>How moderation is used</h1>
      {failed && <p role="alert">Couldn&apos;t load the report.</p>}
      {!report && !failed && <p>Loading…</p>}
      {report && (
        <>
          <p>In the last {report.days} days, RadShift&apos;s moderators acted {report.actions} {report.actions === 1 ? "time" : "times"}.</p>
          <Counts title="By rule" rows={report.by_rule} />
          {report.by_action.length > 0 && <Counts title="By what was done" rows={report.by_action} />}
          <Counts
            title="Appeals"
            rows={[
              { label: "Made", count: report.appeals },
              { label: "Waiting for a decision", count: report.appeals_waiting },
              { label: "Decision overturned", count: report.appeals_overturned },
              { label: "Decision kept", count: decided - report.appeals_overturned },
              { label: "Reviewed by the same moderator, because there was no other", count: report.appeals_by_same_moderator },
            ]}
          />
        </>
      )}
      <p><Link href="/rules">The rules</Link></p>
    </main>
  );
}
