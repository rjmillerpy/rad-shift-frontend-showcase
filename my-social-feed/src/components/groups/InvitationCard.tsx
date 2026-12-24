"use client";
import { useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import type { Invitation } from "@/types/group";
import RulesList from "./RulesList";
import AnnouncementNotice from "./AnnouncementNotice";
import { quiet, row } from "./styles";
import s from "@/components/learning/groupLearning.module.css";
import layout from "./chatLayout.module.css";

const WHY = {
  invite: "invited you to",
  revive: "brought back a chat you were in:",
  fork: "started their own version of a chat you're in:",
} as const;

type Props = { invitation: Invitation; onJoined: (chatId: number) => void; onChanged: () => void };

/** The chat's name, size and rules. Nobody is in a chat until they say yes. */
export default function InvitationCard({ invitation: inv, onJoined, onChanged }: Readonly<Props>) {
  const [share, setShare] = useState(false);
  const [error, setError] = useState("");
  const [accepted, setAccepted] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const announce = inv.chat_kind === "announce";
  const agreed = !announce || accepted === inv.rules_version;
  const path = `/groups/invitations/${inv.id}`;

  const accept = async () => {
    if (!agreed || busy) return;
    setBusy(true);
    try {
      const res = await api.post(`${path}/accept`, { rules_version: inv.rules_version, share_history: share });
      onJoined(res.data.id);
    } catch (e) {
      setAccepted(null);
      setError(errorDetail(e, "Couldn't join"));
      onChanged(); // the rules may have changed since this was loaded
    } finally {
      setBusy(false);
    }
  };
  const decline = async () => {
    try {
      await api.post(`${path}/decline`);
    } catch (e) {
      setError(errorDetail(e, "Couldn't decline"));
    }
    onChanged();
  };

  return (
    <section className={`surface ${s.tile} ${layout.room}`} data-role="panel"
      aria-label={`Invitation to ${inv.name}`}>
      <p style={{ marginTop: 0 }}><strong className="keep-case">{inv.invited_by}</strong> {WHY[inv.kind]} <strong className="keep-case">{inv.name}</strong></p>
      <p style={quiet}>{inv.member_count} {inv.member_count === 1 ? "person" : "people"} in it now</p>
      {announce && <p style={quiet}>not end-to-end encrypted</p>}
      {inv.has_someone_i_blocked && <p style={quiet}>Someone you&apos;ve blocked is in this chat.</p>}
      <AnnouncementNotice kind={inv.chat_kind} />
      <RulesList rules={inv.rules} />
      {inv.kind === "revive" && (
        <label style={{ display: "block", marginBottom: 8 }}>
          <input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} /> I agree to bring back the old
          messages. They show again only if everyone who returns agrees.
        </label>
      )}
      {announce && <label className={s.choice}>
        <input type="checkbox" checked={agreed} disabled={busy}
          onChange={(e) => setAccepted(e.target.checked ? inv.rules_version : null)} />
        i agree to the rules
      </label>}
      <div style={row}>
        <button type="button" className={s.primary} disabled={!agreed || busy}
          onClick={() => void accept()}>{announce ? "join chat" : "Accept the rules and join"}</button>
        <button type="button" disabled={busy} onClick={() => void decline()}>Decline</button>
      </div>
      <p style={quiet}>Declining doesn&apos;t tell anyone.</p>
      {error && <p role="alert">{error}</p>}
    </section>
  );
}
