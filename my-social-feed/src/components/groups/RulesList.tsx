import Link from "next/link";
import type { ChatRule } from "@/types/group";
import { quiet } from "./styles";

/** A chat's own rules, with the site's always behind them. */
export default function RulesList({ rules }: Readonly<{ rules: ChatRule[] }>) {
  return (
    <>
      {rules.length > 0 && <ol style={{ listStyle: "decimal", paddingLeft: 24 }}>{rules.map((rule) => <li key={rule.id} className="keep-case">{rule.text}</li>)}</ol>}
      <p style={quiet}>
        {rules.length > 0 ? "As well as these, " : "This chat has no rules of its own. "}
        <Link href="/rules">RadShift&apos;s rules</Link> always apply.
      </p>
    </>
  );
}
