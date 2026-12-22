"use client";
import { useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import Modal from "@/components/Modal";
import type { Chat } from "@/types/group";
import RulePicker from "./RulePicker";
import { panel, quiet, row } from "./styles";

/** What an admin wants to do, and to whom. */
export type Act =
  | { kind: "remove"; username: string; messageId: number }
  | { kind: "mute"; username: string }
  | { kind: "ban"; username: string };

const TITLES = { remove: "Remove a message by", mute: "Mute", ban: "Remove or ban" } as const;
const MUTES = [[1, "1 hour"], [8, "8 hours"], [24, "1 day"], [72, "3 days"], [168, "1 week"]] as const;
const BANS = [["0", "Remove, they can come back"], ["1", "Ban for 1 day"], ["7", "Ban for 7 days"], ["30", "Ban for 30 days"], ["permanent", "Ban for good (a second admin has to agree)"]] as const;

type Props = { chat: Chat; act: Act; onClose: () => void; onDone: () => void };

/** Removing a message, muting or banning: always with the rule that was broken. */
export default function ActDialog({ chat, act, onClose, onDone }: Readonly<Props>) {
  const [rule, setRule] = useState("");
  const [hours, setHours] = useState(24);
  const [length, setLength] = useState("7");
  const [error, setError] = useState("");
  const title = `${TITLES[act.kind]} ${act.username}`;

  const submit = async () => {
    const { username } = act;
    try {
      if (act.kind === "remove") await api.post(`/groups/${chat.id}/messages/${act.messageId}/remove`, { rule });
      if (act.kind === "mute") await api.post(`/groups/${chat.id}/mutes`, { username, hours, rule });
      if (act.kind === "ban") {
        const how = length === "permanent" ? { permanent: true } : { days: Number(length) };
        await api.post(`/groups/${chat.id}/bans`, { username, rule, ...how });
      }
      onDone();
      onClose();
    } catch (e) {
      setError(errorDetail(e, "Couldn't do that"));
    }
  };

  return (
    <Modal label={title} onClose={onClose} panelStyle={panel}>
      <h2 style={{ marginTop: 0, fontSize: 18 }}>{TITLES[act.kind]} <span className="keep-case">{act.username}</span></h2>
      <RulePicker chatRules={chat.rules} value={rule} onChange={setRule} />
      {act.kind === "mute" && (
        <label>
          For{" "}
          <select value={hours} onChange={(e) => setHours(Number(e.target.value))}>
            {MUTES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      )}
      {act.kind === "ban" && (
        <label>
          What happens{" "}
          <select value={length} onChange={(e) => setLength(e.target.value)} style={{ maxWidth: "100%" }}>
            {BANS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      )}
      <p style={quiet}>They&apos;re told which rule, and everyone in the chat can see this in the log.</p>
      {error && <p role="alert">{error}</p>}
      <div style={row}>
        <button type="button" disabled={!rule} onClick={() => void submit()}>Confirm</button>
        <button type="button" onClick={onClose}>Cancel</button>
      </div>
    </Modal>
  );
}
