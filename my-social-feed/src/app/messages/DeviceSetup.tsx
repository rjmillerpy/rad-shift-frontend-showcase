"use client";
import { useEffect, useState } from "react";
import { errorDetail } from "@/lib/apiError";
import { restoreDevice, serverBackup, setUpDevice } from "@/lib/dmKeys";
import type { MyDevice } from "@/lib/dmCrypto";

/** First visit on this browser: make a key, or bring one back from the recovery backup. */
export default function DeviceSetup({ username, onReady }: { username: string; onReady: (d: MyDevice) => void }) {
  const [hasBackup, setHasBackup] = useState(false);
  const [passphrase, setPassphrase] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void (async () => {
      try {
        setHasBackup(Boolean(await serverBackup()));
      } catch {
        setHasBackup(false);
      }
    })();
  }, []);

  const run = async (work: () => Promise<MyDevice>, fallback: string) => {
    setBusy(true);
    setError("");
    try {
      onReady(await work());
    } catch (e) {
      setError(e instanceof Error && !("isAxiosError" in e) ? e.message : errorDetail(e, fallback));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section style={{ border: "1px solid #ddd", borderRadius: 8, padding: 16 }}>
      <h2 style={{ marginTop: 0 }}>Set up encrypted messages</h2>
      <p>
        Messages are end-to-end encrypted: only you and the person you&apos;re talking to can read them, not RadShift.
        This browser makes its own key, which never leaves it.
      </p>
      {hasBackup && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void run(() => restoreDevice(username, passphrase), "Couldn't restore");
          }}
          style={{ marginBottom: 12 }}
        >
          <label>
            Recovery passphrase{" "}
            <input type="password" value={passphrase} onChange={(e) => setPassphrase(e.target.value)} autoComplete="off" />
          </label>{" "}
          <button type="submit" disabled={busy || !passphrase}>Restore my key</button>
          <p style={{ color: "#555", margin: "4px 0" }}>Restoring brings back messages sent to your backed-up key.</p>
        </form>
      )}
      <button onClick={() => void run(() => setUpDevice(username), "Couldn't set up")} disabled={busy}>
        {hasBackup ? "Start fresh on this browser instead" : "Set up this browser"}
      </button>
      {busy && <p role="status">Working… (restoring takes a few seconds on purpose)</p>}
      {error && <p role="alert">{error === "The operation failed for an operation-specific reason" ? "Wrong passphrase" : error}</p>}
    </section>
  );
}
