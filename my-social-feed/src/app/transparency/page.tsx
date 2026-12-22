"use client";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import api from "@/lib/api";
import FloatingButtons from "@/components/FloatingButtons";
import SocialButton from "@/components/social/SocialButton";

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
  log_entries: number;
  log_head: string;
};

function Counts({ title, rows }: Readonly<{ title: string; rows: Count[] }>) {
  return (
    <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 24 }}>
      <caption style={{ textAlign: "left", fontWeight: 700, padding: "6px 0" }}>{title}</caption>
      <tbody>
        {rows.map((row) => (
          <tr key={row.label}>
            <th scope="row" style={{ textAlign: "left", fontWeight: 400, padding: "6px 0" }}>{row.label}</th>
            <td style={{ textAlign: "right" }}>{row.count}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const inputStyle = {
  display: "block",
  boxSizing: "border-box",
  width: "100%",
  minWidth: 0,
  minHeight: 44,
  marginTop: 6,
  padding: "10px 12px",
  font: "inherit",
  border: 0,
} as const;

function CheckSavedCode() {
  const [checking, setChecking] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  function clearResult() {
    setStatus("");
    setError("");
  }

  async function checkCode(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (checking) return;

    const fields = new FormData(event.currentTarget);
    const number = Number(fields.get("number"));
    const savedCode = String(fields.get("code") ?? "").trim().toLowerCase();
    clearResult();

    if (!Number.isSafeInteger(number) || number < 1) {
      setError("Enter a whole number of records greater than zero.");
      return;
    }
    if (!savedCode) {
      setError("Enter the code you saved.");
      return;
    }

    setChecking(true);
    setStatus("Checking…");
    try {
      const { data } = await api.get(`/moderation/transparency/record/${number}`);
      if (data?.number !== number || typeof data.code !== "string" || !/^[0-9a-f]{64}$/i.test(data.code.trim())) {
        throw new Error("Invalid record response");
      }
      setStatus(
        data.code.trim().toLowerCase() === savedCode
          ? "It matches: nothing before that point has changed."
          : "It doesn't match: the record has changed since you saved that code."
      );
    } catch (err: unknown) {
      const response = (err as { response?: { status?: number; data?: { detail?: unknown } } } | null)?.response;
      if (response?.status === 404 && typeof response.data?.detail === "string") {
        setStatus(response.data.detail);
      } else {
        setStatus("");
        setError("Couldn't check that code. Please try again.");
      }
    } finally {
      setChecking(false);
    }
  }

  return (
    <form
      aria-labelledby="check-code-heading"
      onSubmit={checkCode}
      onChange={clearResult}
      noValidate
      style={{ minWidth: 0, marginTop: 24 }}
    >
      <h3 id="check-code-heading">Check a code you saved</h3>
      <label style={{ display: "block", marginBottom: 16 }}>
        Number of records when you saved it
        <input
          name="number"
          type="number"
          inputMode="numeric"
          min={1}
          step={1}
          required
          disabled={checking}
          style={inputStyle}
        />
      </label>
      <label style={{ display: "block", marginBottom: 16 }}>
        Code you saved
        <input
          name="code"
          type="text"
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          required
          disabled={checking}
          style={{ ...inputStyle, fontFamily: "monospace" }}
        />
      </label>
      <SocialButton type="submit" disabled={checking} style={{ minHeight: 44 }}>
        Check
      </SocialButton>
      <p role="status" aria-live="polite">{status}</p>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

export default function TransparencyPage() {
  const [report, setReport] = useState<Report | null>(null);
  const [failed, setFailed] = useState(false);
  const [copyStatus, setCopyStatus] = useState("");
  const [copyError, setCopyError] = useState("");

  async function copyCode(code: string) {
    setCopyStatus("");
    setCopyError("");
    try {
      await navigator.clipboard.writeText(code);
      setCopyStatus("Copied.");
    } catch {
      setCopyError("Couldn't copy. Select the code to copy it yourself.");
    }
  }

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
    <main style={{ padding: 20, maxWidth: 640, margin: "auto", overflowWrap: "anywhere" }}>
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
          <section aria-labelledby="record-heading">
            <h2 id="record-heading">Tamper-evident record</h2>
            <p>
              Each moderation action is linked to the one before it. Save the number of records and the latest code together. You can check them later, even after more actions are added. If an earlier action changes or is deleted, the code at that point will change too.
            </p>
            <p>Records: {report.log_entries}</p>
            {report.log_entries === 0 ? (
              <p>No moderation actions yet.</p>
            ) : (
              <>
                <p>Latest code:</p>
                <code
                  style={{
                    display: "block",
                    fontFamily: "monospace",
                    wordBreak: "break-all",
                    whiteSpace: "normal",
                    userSelect: "text",
                    marginBottom: 12,
                  }}
                >
                  {report.log_head}
                </code>
                <SocialButton
                  type="button"
                  onClick={() => void copyCode(report.log_head)}
                  style={{ minHeight: 44 }}
                >
                  Copy
                </SocialButton>
                <p role="status" aria-live="polite">{copyStatus}</p>
                {copyError && <p role="alert">{copyError}</p>}
              </>
            )}
            <CheckSavedCode />
          </section>
        </>
      )}
      <p><Link href="/rules" className="rs-link">The rules</Link></p>
    </main>
  );
}
