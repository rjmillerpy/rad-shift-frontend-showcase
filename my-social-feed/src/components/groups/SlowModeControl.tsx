"use client";

import { useRef, useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";
import { isAdmin, type Chat, type SlowMode } from "@/types/group";
import RulePicker from "./RulePicker";
import s from "@/components/learning/groupLearning.module.css";

type Props = {
  chat: Chat;
  channel: number;
  mode?: SlowMode;
  onChanged: () => void;
};

export default function SlowModeControl({ chat, channel, mode, onChanged }: Readonly<Props>) {
  const [open, setOpen] = useState(false);
  const [seconds, setSeconds] = useState(mode?.seconds ?? 0);
  const [hours, setHours] = useState("1");
  const [rule, setRule] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  if (!isAdmin(chat.my_role)) return null;

  function close() {
    setOpen(false);
    setError("");
    toggle.current?.focus();
  }

  async function save() {
    if (busy || (seconds && !rule)) return;
    setBusy(true);
    setError("");
    try {
      await api.put(`/groups/${chat.id}/channels/${channel}/slow`, {
        seconds, hours: hours === "keep" ? null : Number(hours),
        ...(seconds > 0 && { rule }),
      });
      close();
      onChanged();
    } catch (e) {
      setError(errorDetail(e, "couldn’t save slow mode.").toLowerCase());
    } finally {
      setBusy(false);
    }
  }

  return (
    <div onKeyDown={(e) => { if (open && e.key === "Escape") close(); }}>
      <button type="button" ref={toggle} aria-expanded={open} onClick={() => {
        setSeconds(mode?.seconds ?? 0);
        setRule("");
        setHours("1");
        setOpen(!open);
      }}>slow mode</button>
      {open && <form className={`surface ${s.form} ${s.tile}`} data-role="panel"
        onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <label>one message every
          <select value={seconds} onChange={(e) => setSeconds(Number(e.target.value))}>
            <option value={0}>off</option>
            <option value={30}>30 sec</option>
            {[2, 5, 15].map((n) => <option key={n} value={n * 60}>{n} min</option>)}
          </select>
        </label>
        {seconds > 0 && <>
          <label>for<select value={hours} onChange={(e) => setHours(e.target.value)}>
            <option value="1">1 hour</option>
            <option value="8">8 hours</option>
            <option value="24">24 hours</option>
            <option value="keep">keep on</option>
          </select></label>
          <RulePicker label="which rule?" chatRules={chat.rules} value={rule} onChange={setRule} />
        </>}
        {error && <p role="alert">{error}</p>}
        <div className={s.row}>
          <button className={s.primary} disabled={busy || (seconds > 0 && !rule)}>save</button>
          <button type="button" onClick={close}>cancel</button>
        </div>
      </form>}
    </div>
  );
}
