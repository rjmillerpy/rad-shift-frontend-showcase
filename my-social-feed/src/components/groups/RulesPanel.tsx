"use client";
import { useState } from "react";
import api from "@/lib/api";
import { isAdmin, type Chat } from "@/types/group";
import { splitLines } from "./NewChatForm";
import RulesList from "./RulesList";
import { quiet, row } from "./styles";

type Props = { chat: Chat; run: (call: () => Promise<unknown>, done?: string) => void };

export default function RulesPanel({ chat, run }: Readonly<Props>) {
  const [draft, setDraft] = useState<string | null>(null);
  if (draft === null) {
    return (
      <>
        <RulesList rules={chat.rules} />
        {isAdmin(chat.my_role) && <button type="button" onClick={() => setDraft(chat.rules.map((r) => r.text).join("\n"))}>Change the rules</button>}
      </>
    );
  }
  const save = () => {
    run(() => api.put(`/groups/${chat.id}/rules`, { rules: splitLines(draft) }));
    setDraft(null);
  };
  return (
    <>
      <label>One rule per line<textarea rows={6} style={{ width: "100%" }} value={draft} onChange={(e) => setDraft(e.target.value)} /></label>
      <p style={quiet}>Everyone is told, and a new rule can&apos;t be used against anything said before it.</p>
      <div style={row}>
        <button type="button" onClick={save}>Save</button>
        <button type="button" onClick={() => setDraft(null)}>Cancel</button>
      </div>
    </>
  );
}
