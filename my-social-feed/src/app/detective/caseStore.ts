/**
 * Today's case, kept on this device: once a case is drawn, the Detective tab
 * and Amble's town both work the same one, and an accusation made in one
 * shows in the other. A case from another day is ignored.
 */
import { buildCase, type Case } from "./caseFile";
import type { Post } from "@/types/post";

export const CASE_KEY = "detective_case";

export interface CaseState {
  day: string;
  case: Case;
  /** Suspects accused and found innocent, in order. */
  cleared: string[];
  solved: boolean;
}

export function loadCase(day: string): CaseState | null {
  try {
    const saved = JSON.parse(localStorage.getItem(CASE_KEY) ?? "null") as CaseState | null;
    return saved?.day === day && saved.case?.mystery ? saved : null;
  } catch {
    return null; // storage blocked or garbled: draw again
  }
}

export function saveCase(state: CaseState): void {
  try {
    localStorage.setItem(CASE_KEY, JSON.stringify(state));
  } catch { /* not kept; this view still works */ }
}

/** The day's saved case, or a new one drawn from these posts (and saved); null when there's no case to draw. */
export function todaysCase(posts: readonly Post[], day: string): CaseState | null {
  const saved = loadCase(day);
  if (saved) return saved;
  const drawn = buildCase(posts, day);
  if (!drawn) return null;
  const state = { day, case: drawn, cleared: [], solved: false };
  saveCase(state);
  return state;
}

/** Name a suspect: right closes the case, wrong clears them. Saved; a closed case doesn't change. */
export function accuse(state: CaseState, suspect: string): CaseState {
  if (state.solved || !state.case.suspects.includes(suspect) || state.cleared.includes(suspect)) return state;
  const next = suspect === state.case.culprit
    ? { ...state, solved: true }
    : { ...state, cleared: [...state.cleared, suspect] };
  saveCase(next);
  return next;
}

/** One line on how the case stands, preserving the suspects' usernames. */
export function verdictLine(state: CaseState): string {
  if (state.solved) return `case closed: it was @${state.case.culprit}.`;
  if (state.cleared.length > 0) return `not ${state.cleared.map((u) => `@${u}`).join(" or ")}. keep looking.`;
  return "who wrote it?";
}
