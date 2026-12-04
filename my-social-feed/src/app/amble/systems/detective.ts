/**
 * Detective in the town: today's case (src/app/detective/caseStore.ts, the
 * same one the Detective tab works) told through townsfolk. Each suspect
 * stands in for a witness anchor; the desk carries the brief.
 */
import api from "@/lib/api";
import { CASE_FEED_SIZE } from "@/app/detective/caseFile";
import { loadCase, todaysCase, verdictLine, type CaseState } from "@/app/detective/caseStore";
import { AI_TAG, isAiLabelled } from "@/components/feedMode/postSafety";
import { localDay } from "@/components/feedMode/seeded";
import type { Post } from "@/types/post";
import type { TownDetective } from "../data/townTypes";

/** Today's case: the one saved on this device, else one drawn from the reader's feed. */
export async function caseForTown(day: string = localDay(new Date())): Promise<CaseState | null> {
  const saved = loadCase(day);
  if (saved) return saved;
  const res = await api.get("/posts/algo", { params: { offset: 0, limit: CASE_FEED_SIZE } });
  return todaysCase((res?.data?.posts ?? []) as Post[], day);
}

/** The suspect standing in at this anchor today, if any. */
export function suspectAt(detective: TownDetective, state: CaseState, entityId: string): string | null {
  const i = detective.witnesses.findIndex((w) => w.entityId === entityId);
  return i >= 0 ? state.case.suspects[i] ?? null : null;
}

/** A post's words as a statement: AI-labelled ones carry the tag. */
export function statementText(post: Pick<Post, "text" | "ai_label">): string {
  return (isAiLabelled(post) ? `[${AI_TAG}] ` : "") + post.text;
}

/** What the desk tells the reader: the case, the evidence, where each suspect is, and how it stands. */
export function deskBrief(detective: TownDetective, state: CaseState | null): string[] {
  if (!state) return ["No case today: it takes three people posting."];
  const { case: c } = state;
  return [
    `${c.title}, case no. ${c.number}.`,
    `The evidence: "${statementText(c.mystery)}"`,
    ...c.suspects.map((s, i) => `@${s} is ${detective.witnesses[i]?.where ?? "somewhere in town"}.`),
    verdictLine(state),
  ];
}
