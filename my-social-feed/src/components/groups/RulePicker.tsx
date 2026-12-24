"use client";
import { useId } from "react";
import { useSiteRules } from "@/hooks/useSiteRules";
import type { ChatRule } from "@/types/group";

type Props = { chatRules: ChatRule[]; value: string; onChange: (rule: string) => void; label?: string };

/** Which rule was broken: one of the site's or one of this chat's. Nothing else is a reason. */
export default function RulePicker({ chatRules, value, onChange, label }: Readonly<Props>) {
  const site = useSiteRules();
  const id = useId();
  return (
    <p>
      <label htmlFor={id}>{label ?? "Which rule did they break?"}</label>
      <br />
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)} style={{ width: "100%", padding: 6 }}>
        <option value="">Choose a rule…</option>
        {chatRules.length > 0 && (
          <optgroup label="This chat's rules">
            {chatRules.map((rule, i) => (
              <option key={rule.id} className="keep-case" value={`chat:${rule.id}`}>{i + 1}. {rule.text}</option>
            ))}
          </optgroup>
        )}
        <optgroup label="RadShift's rules">
          {site?.rules.map((rule) => (
            <option key={rule.key} value={`site:${rule.key}`}>{rule.title}</option>
          ))}
        </optgroup>
      </select>
      <small style={{ color: "#555" }}>{site?.principle}</small>
    </p>
  );
}
