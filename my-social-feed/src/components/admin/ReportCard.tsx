"use client";
import { useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import DecisionForm from "./DecisionForm";
import { box, btn, faint } from "./styles";

// The backend's ReportRow (the admin report queue).
export interface Report {
  id: number;
  target_type: string;
  target_id: number | null;
  // The post's text, the blog's title, or "Profile picture of <user>".
  preview: string;
  image_url: string | null;
  /** Whose picture, banner or layout it is. */
  owner_username?: string | null;
  /** null: RadShift raised it itself. */
  reporter_username: string | null;
  reason: string;
  unix_timestamp: number;
  status: string;
  /** Chat messages are attached; opening them is logged. */
  has_messages?: boolean;
}

type Choice = { action: string; label: string };
const BLACKPILL: Choice = { action: "mark_blackpill", label: "Mark blackpill" };
const BLACKPILL_NOTE = "Hide from feeds: a hopeless take on looks, dating or life. Not for people asking for help.";
const SUSPEND: Choice = { action: "suspend_user", label: "Suspend User" };
const BAN: Choice = { action: "ban_user", label: "Ask to Ban User" };
const ON_PERSON = [SUSPEND, BAN];
const IN_CHAT: Choice[] = [
  { action: "remove_from_chat", label: "Remove From Chat" },
  { action: "remove_chat_admin", label: "Take Admin Role Away" },
];
const CLOSE: Choice = { action: "close_chat", label: "Close Chat" };

// What each kind of report is about, and what can be done (lightest first), besides dismissing it.
const KINDS: Record<string, { name: string; choices: Choice[] }> = {
  post: { name: "Post", choices: [{ action: "delete_post", label: "Remove Post" }, ...ON_PERSON] },
  blog: { name: "Blog post", choices: [{ action: "unpublish_blog", label: "Unpublish Blog" }, ...ON_PERSON] },
  profile_picture: { name: "Profile picture", choices: [{ action: "remove_profile_picture", label: "Remove Picture" }, ...ON_PERSON] },
  profile_banner: { name: "Profile banner", choices: [{ action: "remove_profile_banner", label: "Remove Banner" }, ...ON_PERSON] },
  profile_canvas: { name: "Profile layout", choices: [{ action: "remove_profile_canvas", label: "Remove Layout" }, ...ON_PERSON] },
  story: { name: "Story", choices: [{ action: "remove_story", label: "Remove Story" }, ...ON_PERSON] },
  message: { name: "Direct message", choices: ON_PERSON },
  chat_message: { name: "Group chat message", choices: [{ action: "remove_chat_message", label: "Remove Message" }, ...IN_CHAT, ...ON_PERSON] },
  chat_member: { name: "Person in a group chat", choices: [...IN_CHAT, ...ON_PERSON] },
  chat: { name: "Group chat", choices: [CLOSE] },
  chat_bans: { name: "Many bans in one chat", choices: [...IN_CHAT, CLOSE, ...ON_PERSON] },
};
const PREVIEW_CHARS = 280;
const BAN_NOTE = "They're suspended for 7 days now. The ban happens only if a second moderator agrees.";

export default function ReportCard({ report: r, onDone }: Readonly<{ report: Report; onDone: () => void }>) {
  const [choice, setChoice] = useState<Choice | null>(null);
  const [messages, setMessages] = useState<string | null>(null);
  const [error, setError] = useState("");
  const kind = KINDS[r.target_type] ?? { name: r.target_type.replaceAll("_", " "), choices: [] };

  const review = async (body: Record<string, unknown>) => {
    await api.post("/admin/review-report", { report_id: r.id, ...body });
    onDone();
  };
  const markBlackpill = async (reason: string) => {
    await api.post("/admin/review-report", { report_id: r.id, action: BLACKPILL.action, reason });
    onDone();
  };
  const attempt = async (call: () => Promise<void>) => {
    setError("");
    try {
      await call();
    } catch (e) {
      setError(errorDetail(e, "Couldn't do that"));
    }
  };
  const openMessages = async () => {
    const res = await api.get(`/admin/reports/${r.id}/messages`);
    setMessages(res.data.messages);
  };

  return (
    <div style={box}>
      <div style={faint}>
        {kind.name} &middot; reported by <strong className="keep-case">{r.reporter_username ?? "RadShift"}</strong> &middot;{" "}
        {new Date(r.unix_timestamp * 1000).toLocaleDateString()}
      </div>
      <div className="keep-case" style={{ marginBottom: 8, fontSize: 14, lineHeight: 1.5 }}>
        {r.preview.slice(0, PREVIEW_CHARS)}{r.preview.length > PREVIEW_CHARS ? "..." : ""}
      </div>
      {(r.target_type === "profile_canvas" || r.target_type === "story") && r.owner_username && (
        <p style={{ margin: "0 0 8px" }}>
          <a href={`/profile/${encodeURIComponent(r.owner_username)}`} target="_blank" rel="noreferrer">
            {r.target_type === "story" ? `Open @${r.owner_username}'s profile` : "See the reported page"}
          </a>
        </p>
      )}
      {r.image_url && (
        <img src={r.image_url} alt="Reported image" style={{ maxWidth: 160, borderRadius: 8, marginBottom: 8 }} />
      )}
      <div style={faint}>Reason: <span className="keep-case">{r.reason}</span></div>
      {r.has_messages && messages === null && (
        <p><button type="button" style={btn("#2a2a4e")} onClick={() => void attempt(openMessages)}>Read the attached messages (this is logged)</button></p>
      )}
      {messages !== null && <pre style={{ whiteSpace: "pre-wrap", maxHeight: 320, overflowY: "auto", background: "#0f0f1a", padding: 10 }}>{messages}</pre>}
      {choice ? (
        <DecisionForm
          key={choice.action}
          label={choice.label}
          withDays={choice === SUSPEND}
          requiresRule={choice !== BLACKPILL}
          note={choice === BLACKPILL ? BLACKPILL_NOTE : choice === BAN ? BAN_NOTE : undefined}
          onSubmit={({ rule, reason, days }) => choice === BLACKPILL
            ? markBlackpill(reason)
            : review({ action: choice.action, rule, reason, ...(choice === SUSPEND && { days }) })}
          onCancel={() => setChoice(null)}
        />
      ) : (
        <div>
          <button type="button" style={{ ...btn("#555"), minHeight: 44 }} onClick={() => void attempt(() => review({ action: "dismiss" }))}>Dismiss</button>
          {r.target_type === "post" && r.target_id != null && (
            <button
              type="button"
              style={{ ...btn("#b03020"), minHeight: 44 }}
              title={BLACKPILL_NOTE}
              aria-description={BLACKPILL_NOTE}
              onClick={() => setChoice(BLACKPILL)}
            >
              {BLACKPILL.label}
            </button>
          )}
          {kind.choices.map((c) => (
            <button key={c.action} type="button" style={{ ...btn("#b03020"), minHeight: 44 }} onClick={() => setChoice(c)}>{c.label}</button>
          ))}
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
