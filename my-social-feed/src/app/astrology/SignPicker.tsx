"use client";
import React, { useState } from "react";
import { SIGNS, glyphOf, isSign, signFromBirthday, type SignName } from "./signs";
import type { MySign } from "./useMySign";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const CONTROL: React.CSSProperties = { padding: "4px 8px", fontFamily: "inherit", fontSize: 14 };
const BUTTON: React.CSSProperties = { ...CONTROL, cursor: "pointer", borderRadius: 6 };

interface Props {
  mine: MySign;
  signedIn: boolean;
  saveError: string | null;
  onChoose: (sign: SignName | null) => void;
  muted: string;
}

/**
 * The reader's sign, and two optional ways to set it: pick one, or give a
 * birthday (month and day only) and have it worked out. Left alone, the
 * sign is one picked at random.
 */
export default function SignPicker({ mine, signedIn, saveError, onChoose, muted }: Props) {
  const [month, setMonth] = useState("");
  const [day, setDay] = useState("");
  const [birthdayError, setBirthdayError] = useState<string | null>(null);

  const submitBirthday = (e: React.FormEvent) => {
    e.preventDefault();
    const sign = signFromBirthday(Number(month), Number(day));
    if (!sign) {
      setBirthdayError("That isn't a date. Check the month and day.");
      return;
    }
    setBirthdayError(null);
    setMonth("");
    setDay("");
    onChoose(sign);
  };

  return (
    <div data-testid="sign-picker" style={{ marginBottom: 20, fontSize: 14, display: "grid", gap: 10 }}>
      <div data-testid="my-sign">
        Your sign: <strong>{glyphOf(mine.sign)} {mine.sign}</strong>{" "}
        <span style={{ color: muted }}>{mine.chosen ? "(your choice)" : "(picked at random)"}</span>
        {mine.chosen && (
          <button type="button" onClick={() => onChoose(null)} style={{ ...BUTTON, marginLeft: 10 }}>
            Go back to random
          </button>
        )}
      </div>
      <details>
        <summary style={{ cursor: "pointer" }}>Set your sign (optional)</summary>
        <div style={{ display: "grid", gap: 10, marginTop: 10 }}>
          <label>
            Pick it{" "}
            <select aria-label="Your sign" value={mine.chosen ? mine.sign : ""}
              onChange={(e) => { if (isSign(e.target.value)) onChoose(e.target.value); }} style={{ ...CONTROL, marginLeft: 8 }}>
              <option value="">Choose…</option>
              {SIGNS.map((s) => <option key={s.name} value={s.name}>{s.glyph} {s.name}</option>)}
            </select>
          </label>
          <form onSubmit={submitBirthday} aria-label="Work out your sign from your birthday" style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
            <span>or from your birthday</span>
            <select aria-label="Birthday month" value={month} onChange={(e) => setMonth(e.target.value)} style={CONTROL}>
              <option value="">Month</option>
              {MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </select>
            <input aria-label="Birthday day" type="number" inputMode="numeric" min={1} max={31} placeholder="Day"
              value={day} onChange={(e) => setDay(e.target.value)} style={{ ...CONTROL, width: 70 }} />
            <button type="submit" style={BUTTON}>Work it out</button>
          </form>
          {birthdayError && <div role="alert">{birthdayError}</div>}
          <div style={{ fontSize: 12, color: muted }}>
            Your birthday isn&apos;t saved or sent anywhere: only the sign is kept
            {signedIn ? ", on your profile, and other readers see it on your posts here." : ", on this device."}
          </div>
        </div>
      </details>
      {saveError && <div role="alert">{saveError}</div>}
    </div>
  );
}
