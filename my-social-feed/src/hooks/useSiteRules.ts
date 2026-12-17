"use client";
import { useEffect, useState } from "react";
import api from "@/lib/api";

export type SiteRule = { key: string; title: string; text: string };
export type SiteRules = { principle: string; rules: SiteRule[] };

/** The site's rules, the only reasons a moderator may act (backend app/moderation/rules.py). */
export function useSiteRules(): SiteRules | null {
  const [rules, setRules] = useState<SiteRules | null>(null);
  useEffect(() => {
    void (async () => {
      try {
        const res = await api.get("/moderation/rules");
        setRules(res.data);
      } catch {
        setRules({ principle: "", rules: [] });
      }
    })();
  }, []);
  return rules;
}
