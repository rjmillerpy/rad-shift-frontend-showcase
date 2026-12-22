import { useEffect, useState } from "react";
import api from "@/lib/api";
import { SETTINGS, type Settings } from "@/components/feedMode/learning";
import s from "@/components/feedMode/learning.module.css";

const HISTORY = "/learning/history";

function RecordingSwitch() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    api.get<Settings>(SETTINGS).then(({ data }) => {
      if (!current) return;
      setSettings(data);
      setFailed(false);
    }).catch(() => {
      if (current) setFailed(true);
    });
    return () => { current = false; };
  }, [attempt]);

  async function change() {
    if (busy || !settings) return;
    setBusy(true);
    setFailed(false);
    try {
      const { data } = await api.put<Settings>(SETTINGS, {
        ...settings, record_activity: !settings.record_activity,
      });
      setSettings(data);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  if (!settings) return failed ? (
    <div role="alert">couldn’t load settings. <button onClick={() => setAttempt(n => n + 1)}>try again?</button></div>
  ) : <p role="status">loading…</p>;

  return (
    <div>
      <button role="switch" aria-checked={settings.record_activity}
        className={s.key} disabled={busy} onClick={change}>
        <span className={s.track} aria-hidden="true" />keep a record here
      </button>
      {failed && <p role="alert">couldn’t save that. try again?</p>}
    </div>
  );
}

function DeleteHistory({ refresh }: { refresh: () => void }) {
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function remove() {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      await api.delete(HISTORY);
      setConfirm(false);
      refresh();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  if (!confirm) return <button onClick={() => setConfirm(true)}>delete history</button>;
  return (
    <div>
      <p>this clears looking back and deletes settled calls. your saves and open calls stay. delete?</p>
      <div className={s.row}>
        <button disabled={busy} onClick={remove}>yes</button>
        <button disabled={busy} onClick={() => {
          setConfirm(false);
          setFailed(false);
        }}>no</button>
      </div>
      {failed && <p role="alert">couldn’t delete that. try again?</p>}
    </div>
  );
}

export default function HistorySettings({ refresh }: { refresh: () => void }) {
  return (
    <aside id="history-settings" className={s.tile} aria-label="history settings">
      <RecordingSwitch />
      <DeleteHistory refresh={refresh} />
    </aside>
  );
}
