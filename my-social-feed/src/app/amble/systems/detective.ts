import { CASE_FEED_SIZE } from "@/app/detective/caseFile";
import {
  todaysCase,
  verdictLine,
  type CaseState,
} from "@/app/detective/caseStore";
import { AI_TAG, isAiLabelled } from "@/components/feedMode/postSafety";
import { localDay } from "@/components/feedMode/seeded";
import type { Post } from "@/types/post";
import type { TownDetective } from "../data/townTypes";
import { assertReader, readerAccount, readerFeed } from "./feedSlots";

/**
 * Never render a persisted case's post payload directly. Rebind evidence
 * and statements to the current reader's validated feed snapshot.
 */
export async function caseForTown(
  day: string = localDay(new Date()),
): Promise<CaseState | null> {
  const account = readerAccount();
  assertReader(account);

  const posts = await readerFeed(CASE_FEED_SIZE);
  assertReader(account);

  const state = todaysCase(posts, day);
  if (!state) return null;

  const available = new Map(posts.map((post) => [post.id, post]));

  function currentPost(saved: Post): Post {
    const current = available.get(saved.id);

    if (!current || current.username !== saved.username) {
      throw new Error("The saved case is unavailable for this reader.");
    }

    return current;
  }

  const mystery = currentPost(state.case.mystery);

  const statements = Object.fromEntries(
    Object.entries(state.case.statements).map(([suspect, rows]) => [
      suspect,
      rows.map(currentPost),
    ]),
  );

  const authors = new Set(posts.map((post) => post.username));

  if (state.case.suspects.some((suspect) => !authors.has(suspect))) {
    throw new Error("The saved suspects are unavailable for this reader.");
  }

  return {
    ...state,
    case: {
      ...state.case,
      mystery,
      statements,
    },
  };
}

export function suspectAt(
  detective: TownDetective,
  state: CaseState,
  entityId: string,
): string | null {
  const index = detective.witnesses.findIndex(
    (witness) => witness.entityId === entityId,
  );

  return index >= 0 ? state.case.suspects[index] ?? null : null;
}

export function statementText(post: Pick<Post, "text" | "ai_label">): string {
  return (isAiLabelled(post) ? `[${AI_TAG}] ` : "") + post.text;
}

export type BriefEntry = string | { evidence: Post };

export function deskBrief(
  detective: TownDetective,
  state: CaseState | null,
): BriefEntry[] {
  if (!state) return ["no case today: it takes three people posting."];

  const { case: current } = state;

  return [
    // The title is generated entirely from site copy, including saved cases.
    `${current.title.toLowerCase()}, case no. ${current.number}.`,
    { evidence: current.mystery },
    ...current.suspects.map(
      (suspect, index) =>
        `@${suspect} is ${detective.witnesses[index]?.where ?? "somewhere in town"}.`,
    ),
    verdictLine(state),
  ];
}
