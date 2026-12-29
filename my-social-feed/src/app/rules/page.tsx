"use client";
import Link from "next/link";
import FloatingButtons from "@/components/FloatingButtons";
import { useSiteRules } from "@/hooks/useSiteRules";

export default function RulesPage() {
  const site = useSiteRules();
  return (
    <main style={{ padding: 20, maxWidth: 640, margin: "auto" }}>
      <FloatingButtons />
      <h1>The rules</h1>
      <p>These are the only reasons a moderator may act. <strong>{site?.principle}</strong></p>
      {site === null && <p>Loading…</p>}
      {site?.rules.length === 0 && <p role="alert">Couldn&apos;t load the rules. Try again in a moment.</p>}
      <dl>
        {site?.rules.map((rule) => (
          <div key={rule.key} style={{ marginBottom: 12 }}>
            <dt style={{ fontWeight: 700 }}>{rule.title}</dt>
            <dd style={{ margin: 0 }}>{rule.text}</dd>
          </div>
        ))}
      </dl>
      <p style={{ margin: "16px 0 24px" }}>
        <Link href="/rules/blackpill" className="text-inherit underline underline-offset-4">
          What “blackpill” means, and how those posts are handled
        </Link>
      </p>
      <h2>What moderators must do</h2>
      <ul>
        <li>Tell you what they did and which rule it was for. Nothing is hidden from you quietly.</li>
        <li>Start with the lightest thing that works: a label, then removing something, then a suspension of up to 7 days.</li>
        <li>Get a second moderator to agree before anyone is banned for good.</li>
        <li>Hand your appeal to a moderator who wasn&apos;t part of the decision. If there&apos;s no other moderator, that&apos;s counted in public.</li>
      </ul>
      <p><Link href="/standing">Decisions about you</Link> · <Link href="/transparency">How moderation is used</Link></p>
    </main>
  );
}
