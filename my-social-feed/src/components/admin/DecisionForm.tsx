"use client";
import { useState } from "react";
import { errorDetail } from "@/lib/apiError";
import { useSiteRules } from "@/hooks/useSiteRules";
import { btn, input } from "./styles";

export const MAX_SUSPENSION_DAYS = 7;
export type DecisionDetails = { rule: string; reason: string; days: number };

type Props = {
  label: string;
  /** Asks how many days, for a suspension. */
  withDays?: boolean;
  requiresRule?: boolean;
  note?: string;
  onSubmit: (details: DecisionDetails) => Promise<void>;
  onCancel: () => void;
};

/** A reason is always required. Enforcement actions also require a rule. */
export default function DecisionForm({ label, withDays = false, requiresRule = true, note, onSubmit, onCancel }: Readonly<Props>) {
  const site = useSiteRules();
  const [rule, setRule] = useState("");
  const [reason, setReason] = useState("");
  const [days, setDays] = useState(1);
  const [error, setError] = useState("");
  const submit = async () => {
    try {
      await onSubmit({ rule, reason: reason.trim(), days });
    } catch (e) {
      setError(errorDetail(e, "Couldn't do that"));
    }
  };
  return (
    <form aria-label={label} onSubmit={(e) => { e.preventDefault(); void submit(); }} style={{ marginTop: 12 }}>
      {note && <p style={{ marginBottom: 8 }}>{note}</p>}
      {requiresRule && (
        <>
          <label>
            Rule broken
            <select style={input} value={rule} onChange={(e) => setRule(e.target.value)}>
              <option value="">Choose a rule…</option>
              {site?.rules.map((r) => <option key={r.key} value={r.key}>{r.title}: {r.text}</option>)}
            </select>
          </label>
          <p>{site?.principle}</p>
        </>
      )}
      {withDays && (
        <label>
          Days (up to {MAX_SUSPENSION_DAYS})
          <input style={input} type="number" min={1} max={MAX_SUSPENSION_DAYS} value={days} onChange={(e) => setDays(Number(e.target.value))} />
        </label>
      )}
      <label>
        Why (they&apos;ll read this)
        <textarea style={input} rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
      </label>
      {error && <p role="alert">{error}</p>}
      <button type="submit" style={{ ...btn("#b03020"), minHeight: 44 }} disabled={(requiresRule && !rule) || !reason.trim()}>{label}</button>
      <button type="button" style={{ ...btn("#555"), minHeight: 44 }} onClick={onCancel}>Cancel</button>
    </form>
  );
}
