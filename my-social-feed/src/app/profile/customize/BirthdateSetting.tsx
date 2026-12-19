"use client";
import { useEffect, useState } from "react";
import api from "@/lib/api";
import { errorDetail } from "@/lib/apiError";

type Status = { is_set: boolean; age_range: string | null; is_adult: boolean };

/** Accounts made before birthdates were asked: set it once. Shown back only as a range. */
export default function BirthdateSetting() {
  const [status, setStatus] = useState<Status | null>(null);
  const [value, setValue] = useState("");
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    void (async () => {
      try {
        const res = await api.get("/profile/me/birthdate");
        setStatus(res?.data ?? null);
      } catch {
        setStatus(null);
      }
    })();
  }, []);

  const save = async () => {
    try {
      const res = await api.put("/profile/me/birthdate", { birthdate: value });
      setStatus(res.data);
      setConfirming(false);
    } catch (e) {
      setError(errorDetail(e, "Couldn't save"));
    }
  };

  if (!status) return null;
  return (
    <section style={{ margin: "16px 0" }}>
      <h3>Birthdate</h3>
      {status.is_set ? (
        <p>Set: age range {status.age_range}. It can&apos;t be changed here; contact support if it&apos;s wrong.</p>
      ) : (
        <>
          <p style={{ color: "var(--muted)" }}>
            Needed for features with strangers (18+). Others only ever see a range. You can set it once.
          </p>
          <input
            type="date"
            aria-label="Birthdate"
            value={value}
            max={new Date().toISOString().slice(0, 10)}
            onChange={(e) => {
              setValue(e.target.value);
              setConfirming(false);
            }}
          />{" "}
          {confirming ? (
            <>
              <span>Sure? It can&apos;t be changed later.</span> <button onClick={() => void save()}>Yes, save</button>
            </>
          ) : (
            <button disabled={!value} onClick={() => setConfirming(true)}>Save</button>
          )}
          {error && <p role="alert">{error}</p>}
        </>
      )}
    </section>
  );
}
