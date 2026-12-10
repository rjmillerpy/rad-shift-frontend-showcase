"use client";
import React, { useEffect, useState } from "react";
import { WIDGET_THEME } from "../../theme";

/** The backend's default kill switch, in seconds (app/widgets/constants.py). */
export const DEFAULT_TIME_LIMIT = 30;
/** setTimeout's ceiling (2**31 - 1 ms, about 24.8 days), as the backend caps it. */
export const MAX_TIME_LIMIT = 2_147_483;
/** 0 asks the backend for a run with no kill switch at all. */
export const UNLIMITED = 0;

const STORAGE_KEY = "radshift.sandbox.timeLimit";

/** The reviewer's last choice, so a long game isn't cut off again on the next visit. */
export function loadTimeLimit(): number {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return stored === null ? DEFAULT_TIME_LIMIT : parseTimeLimit(stored) ?? DEFAULT_TIME_LIMIT;
  } catch {
    return DEFAULT_TIME_LIMIT; // storage blocked (private mode, policy)
  }
}

export function saveTimeLimit(seconds: number): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, String(seconds));
  } catch {
    // Not remembered; the choice still applies to this visit.
  }
}

/** Whole seconds from 0 (unlimited) to MAX_TIME_LIMIT, or null for anything else. */
export function parseTimeLimit(text: string): number | null {
  if (!/^\d+$/.test(text.trim())) return null;
  const seconds = Number(text);
  return seconds <= MAX_TIME_LIMIT ? seconds : null;
}

const { card, border, textPrimary, textSecondary } = WIDGET_THEME;

/**
 * How long a quarantined run may go before its kill switch stops it: any
 * number of seconds, or unlimited. A new value applies on Enter or when the
 * field loses focus, so typing doesn't restart the widget on every key.
 */
export default function TimeLimitControl({
  seconds,
  onChange,
}: Readonly<{ seconds: number; onChange: (seconds: number) => void }>) {
  const unlimited = seconds === UNLIMITED;
  const [draft, setDraft] = useState(String(unlimited ? DEFAULT_TIME_LIMIT : seconds));
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    if (!unlimited) setDraft(String(seconds));
  }, [seconds, unlimited]);

  const commit = () => {
    const parsed = parseTimeLimit(draft);
    if (parsed === null || parsed === UNLIMITED) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    if (parsed !== seconds) onChange(parsed);
  };

  return (
    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
      <label htmlFor="sandbox-time-limit" style={{ fontSize: 13, color: textSecondary }}>
        Time limit (seconds):
      </label>
      <input
        id="sandbox-time-limit"
        type="number"
        inputMode="numeric"
        min={1}
        max={MAX_TIME_LIMIT}
        step={1}
        value={draft}
        disabled={unlimited}
        aria-invalid={invalid}
        aria-describedby={invalid ? "sandbox-time-limit-error" : undefined}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => { if (e.key === "Enter") commit(); }}
        style={{
          width: 110, padding: "6px 10px", background: card, borderRadius: 6, color: textPrimary,
          border: `1px solid ${invalid ? "#c0392b" : border}`, fontSize: 13, fontFamily: "inherit",
          opacity: unlimited ? 0.5 : 1,
        }}
      />
      <label style={{ fontSize: 13, color: textPrimary, display: "flex", gap: 6, alignItems: "center" }}>
        <input
          type="checkbox"
          checked={unlimited}
          onChange={(e) => {
            setInvalid(false);
            onChange(e.target.checked ? UNLIMITED : parseTimeLimit(draft) || DEFAULT_TIME_LIMIT);
          }}
        />
        {" "}Unlimited
      </label>
      {invalid && (
        <span id="sandbox-time-limit-error" role="alert" style={{ fontSize: 12, color: "#c0392b" }}>
          Whole seconds from 1 to {MAX_TIME_LIMIT.toLocaleString("en-US")}, or tick Unlimited.
        </span>
      )}
    </div>
  );
}
