"use client";
import { useState } from "react";
import { errorDetail } from "@/lib/apiError";
import { MIN_PASSPHRASE, saveBackup } from "@/lib/dmKeys";

/** Optional: keep this browser's key on the server, locked with a passphrase only you know. */
export default function RecoveryBackup({ username }: { username: string }) {
  const [passphrase, setPassphrase] = useState("");
  const [again, setAgain] = useState("");
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const mismatch = again.length > 0 && again !== passphrase;

  const save = async () => {
    setBusy(true);
    setStatus("");
    try {
      await saveBackup(username, passphrase);
      setPassphrase("");
      setAgain("");
      setStatus("Backup saved. Keep the passphrase somewhere safe: nobody, RadShift included, can reset it.");
    } catch (e) {
      setStatus(e instanceof Error && !("isAxiosError" in e) ? e.message : errorDetail(e, "Couldn't save the backup"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <details style={{ marginTop: 24 }}>
      <summary>Recovery passphrase</summary>
      <p style={{ color: "#555" }}>
        Without a backup, clearing this browser&apos;s data or losing the device loses your message history. A backup
        is your key locked with a passphrase; RadShift stores it but can&apos;t open it.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        <label style={{ display: "block" }}>
          Passphrase (at least {MIN_PASSPHRASE} characters){" "}
          <input type="password" value={passphrase} onChange={(e) => setPassphrase(e.target.value)} autoComplete="new-password" />
        </label>
        <label style={{ display: "block", marginTop: 6 }}>
          Again <input type="password" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" />
        </label>
        <button type="submit" disabled={busy || passphrase.length < MIN_PASSPHRASE || again !== passphrase} style={{ marginTop: 8 }}>
          Save backup
        </button>
        {mismatch && <span role="alert"> The two don&apos;t match.</span>}
      </form>
      {status && <p role="status">{status}</p>}
    </details>
  );
}
