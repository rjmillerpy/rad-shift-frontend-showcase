"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import ReportButton from "@/components/ReportButton";
import { isAdmin, type Chat } from "@/types/group";
import { quiet, row } from "./styles";

type Props = { chat: Chat; run: (call: () => Promise<unknown>, done?: string) => void };
const NOTIFY = [["all", "Every message"], ["mentions", "Only when I'm mentioned or replied to"], ["none", "Nothing"]] as const;

export default function SettingsPanel({ chat, run }: Readonly<Props>) {
  const router = useRouter();
  const [name, setName] = useState(chat.name);
  const [forkName, setForkName] = useState("");
  const [withAdmins, setWithAdmins] = useState(false);
  const base = `/groups/${chat.id}`;
  const settings = (changes: Partial<Pick<Chat, "show_receipts" | "notify">>) =>
    run(() => api.put(`${base}/me`, { show_receipts: chat.show_receipts, notify: chat.notify, ...changes }));
  const go = (question: string, call: () => Promise<unknown>) => {
    if (window.confirm(question)) run(async () => { await call(); router.push("/groups"); });
  };
  const fork = () => run(async () => {
    const res = await api.post(`${base}/fork`, { name: forkName.trim(), include_admins: withAdmins });
    router.push(`/groups/${res.data.id}`);
  });

  return (
    <>
      <fieldset>
        <legend>For me</legend>
        <label>
          Tell me about{" "}
          <select value={chat.notify} onChange={(e) => settings({ notify: e.target.value as Chat["notify"] })}>
            {NOTIFY.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
        <label style={{ display: "block", marginTop: 8 }}>
          <input type="checkbox" checked={chat.show_receipts} onChange={(e) => settings({ show_receipts: e.target.checked })} /> Read receipts
        </label>
        <p style={quiet}>Off unless you turn them on. You see when others have read messages only while you share it too.</p>
      </fieldset>
      {isAdmin(chat.my_role) && (
        <form style={{ ...row, margin: "12px 0" }} onSubmit={(e) => { e.preventDefault(); run(() => api.put(`${base}/name`, { name: name.trim() })); }}>
          <input aria-label="Chat name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
          <button type="submit" disabled={!name.trim() || name.trim() === chat.name}>Rename</button>
        </form>
      )}
      <fieldset>
        <legend>Start your own version</legend>
        <p style={quiet}>Don&apos;t like how this chat is run? Start one you own. Everyone here is invited, and people who come keep the messages they could already read.</p>
        <label>Name <input value={forkName} maxLength={80} onChange={(e) => setForkName(e.target.value)} /></label>
        <label style={{ display: "block" }}><input type="checkbox" checked={withAdmins} onChange={(e) => setWithAdmins(e.target.checked)} /> Invite the admins too</label>
        <button type="button" disabled={!forkName.trim()} onClick={fork}>Start it</button>
      </fieldset>
      <div style={{ ...row, marginTop: 12 }}>
        <button type="button" onClick={() => go("Leave this chat? Nobody is notified.", () => api.post(`${base}/leave`))}>Leave quietly</button>
        {chat.my_role === "owner" && (
          <button type="button" onClick={() => go("End this chat for everyone? Anyone in it can revive it for 30 days.", () => api.post(`${base}/end`))}>End the chat</button>
        )}
        <ReportButton endpoint={`${base}/report`} subject="chat" />
      </div>
    </>
  );
}
