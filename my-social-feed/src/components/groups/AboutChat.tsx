"use client";
import { useState } from "react";
import { errorDetail } from "@/lib/apiError";
import { isAdmin, type Chat, type ChatOverview } from "@/types/group";
import ChatTools from "./ChatTools";
import s from "@/components/learning/groupLearning.module.css";
import layout from "./chatLayout.module.css";
import type { Act } from "./ActDialog";
import BansPanel from "./BansPanel";
import LogPanel from "./LogPanel";
import PeoplePanel from "./PeoplePanel";
import RulesPanel from "./RulesPanel";
import SettingsPanel from "./SettingsPanel";
import VotesPanel from "./VotesPanel";
import { row } from "./styles";

const TABS = { people: "People", rules: "Rules", log: "Log", bans: "Bans", votes: "Votes", settings: "Settings" } as const;
type Tab = keyof typeof TABS;
type Props = { chat: Chat; overview?: ChatOverview | null; onAct: (act: Act) => void; onChanged: () => void };

/** Who's in the chat, its rules, and everything its admins have done. */
export default function AboutChat({ chat, overview, onAct, onChanged }: Readonly<Props>) {
  const [tab, setTab] = useState<Tab>("people");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  const run = (call: () => Promise<unknown>, done = "") => {
    setError("");
    setNotice("");
    void (async () => {
      try {
        await call();
        setNotice(done);
        onChanged();
      } catch (e) {
        setError(errorDetail(e, "Couldn't do that"));
      }
    })();
  };

  return (
    <section className={`surface ${s.tile} ${layout.room}`} data-role="panel" aria-label="About this chat">
      <div role="tablist" style={{ ...row, marginBottom: 10 }}>
        {(Object.keys(TABS) as Tab[]).map((key) => (
          <button key={key} type="button" role="tab" aria-selected={tab === key} onClick={() => setTab(key)} style={{ fontWeight: tab === key ? 700 : 400 }}>{TABS[key]}</button>
        ))}
      </div>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
      <div role="tabpanel" aria-label={TABS[tab]}>
        {tab === "people" && (
          <div className={overview && isAdmin(chat.my_role) ? layout.columns : undefined}>
            <div className={`surface ${s.item}`} data-role="panel">
              <PeoplePanel chat={chat} onAct={onAct} run={run} />
            </div>
            {overview && isAdmin(chat.my_role) &&
              <ChatTools chat={chat} tools={overview.tools} onChanged={onChanged} />}
          </div>
        )}
        {tab === "rules" && <RulesPanel chat={chat} run={run} />}
        {tab === "log" && <LogPanel chatId={chat.id} />}
        {tab === "bans" && <BansPanel chat={chat} onVote={() => setTab("votes")} />}
        {tab === "votes" && <VotesPanel chat={chat} />}
        {tab === "settings" && <SettingsPanel key={chat.name} chat={chat} run={run} />}
      </div>
    </section>
  );
}
