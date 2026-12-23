import type { CaseState } from "@/app/detective/caseStore";
import type { AmblePost, EntityAnchor, EntityType, TilePosition } from "../data/schema";
import { TOWN } from "../data/town";
import { offerWalk } from "./favours";
import { fetchEntityContent } from "../services/content";
import { caseForTown, deskBrief, suspectAt, type BriefEntry } from "./detective";
import { readerFeed, slotsNeeded, toAmblePost } from "./feedSlots";
import { venueFor, type OpenVenue } from "./venues";

export type DialogueLine = {
  speaker: string;
  text: string;
};

export type EntityHandler = (entity: EntityAnchor) => DialogueLine;

const byId = new Map<string, EntityHandler>();
const byType = new Map<EntityType, EntityHandler>();

export function registerHandler(id: string, handler: EntityHandler): void {
  byId.set(id, handler);
}

export function registerTypeHandler(
  type: EntityType,
  handler: EntityHandler,
): void {
  byType.set(type, handler);
}

export function resolveDialogue(entity: EntityAnchor): DialogueLine {
  const specific = byId.get(entity.id);
  if (specific) return specific(entity);

  const typed = byType.get(entity.type);
  if (typed) return typed(entity);

  return {
    speaker: "…",
    text: "There's nothing much to see here.",
  };
}

export function _resetHandlersForTests(): void {
  byId.clear();
  byType.clear();
}

export type PostContent = {
  kind: "posts";
  posts: readonly AmblePost[];
  nextCursor: string | null;
};

export type LineContent = {
  kind: "line";
  line: DialogueLine;
};

export type EmptyContent = {
  kind: "empty";
  fallback: DialogueLine;
};

export type VenueContent = {
  kind: "venue";
  brief?: BriefEntry[];
} & OpenVenue;

export type SuspectContent = {
  kind: "suspect";
  suspect: string;
  state: CaseState;
};

export type ErrorContent = { kind: "error" };

export type InteractionResult =
  | PostContent
  | LineContent
  | EmptyContent
  | VenueContent
  | SuspectContent
  | ErrorContent;

const BLANK_WALL: DialogueLine = {
  speaker: "The wall",
  text: "Nothing scratched here yet.",
};

const EMPTY_FALLBACKS: Record<EntityType, DialogueLine> = {
  npc: {
    speaker: "…",
    text: "They give a small wave and keep to themselves today.",
  },
  sign: {
    speaker: "Sign",
    text: "The board is empty — nothing new posted yet.",
  },
  building: {
    speaker: "You look inside",
    text: "It's quiet today. Nobody's around.",
  },
  object: {
    speaker: "You look closer",
    text: "Nothing much to see right now.",
  },
};

/**
 * Check before consuming a cached reader position. Ordinary conversation
 * still goes through resolveInteraction with its original cursor.
 */
export function residentOffer(
  entity: EntityAnchor,
  position: TilePosition,
  date = new Date(),
) {
  if (byId.has(entity.id) || entity.type !== "npc" ||
      TOWN.detective?.witnesses.some(w => w.entityId === entity.id) ||
      TOWN.feedSlots[entity.id] !== undefined || venueFor(entity.id)) return null;

  return offerWalk(entity, position, date);
}

export async function resolveInteraction(
  entity: EntityAnchor,
  cursor: string | null,
): Promise<InteractionResult> {
  try {
    return await resolveContent(entity, cursor);
  } catch {
    return { kind: "error" };
  }
}

async function resolveContent(
  entity: EntityAnchor,
  cursor: string | null,
): Promise<InteractionResult> {
  const venue = venueFor(entity.id);
  const detective = TOWN.detective;

  if (venue && detective?.deskId === entity.id) {
    const state = await caseForTown();
    return { kind: "venue", ...venue, brief: deskBrief(detective, state) };
  }

  if (venue) return { kind: "venue", ...venue };

  const slot = TOWN.feedSlots[entity.id];

  if (slot !== undefined) {
    const posts = await readerFeed(slotsNeeded(TOWN.feedSlots));
    const post = posts[slot];

    return post
      ? { kind: "posts", posts: [toAmblePost(post)], nextCursor: null }
      : { kind: "empty", fallback: BLANK_WALL };
  }

  if (detective?.witnesses.some((witness) => witness.entityId === entity.id)) {
    const state = await caseForTown();
    const suspect = state && suspectAt(detective, state, entity.id);

    if (state && suspect) return { kind: "suspect", suspect, state };
  }

  const specific = byId.get(entity.id);
  if (specific) return { kind: "line", line: specific(entity) };

  const binding = entity.contentId ?? entity.id;
  const visited = new Set<string>();
  let next = cursor;

  // Empty intermediate pages can occur when moderation filters a page.
  // A finite limit prevents a broken service from looping indefinitely.
  for (let page = 0; page < 20; page += 1) {
    if (next !== null) {
      if (visited.has(next)) throw new Error("Repeated reading cursor.");
      visited.add(next);
    }

    const response = await fetchEntityContent(binding, next);

    if (response.next_cursor !== null && visited.has(response.next_cursor)) {
      throw new Error("Repeated reading cursor.");
    }

    if (response.posts.length > 0) {
      return {
        kind: "posts",
        posts: response.posts,
        nextCursor: response.next_cursor,
      };
    }

    if (response.next_cursor === null) {
      return { kind: "empty", fallback: EMPTY_FALLBACKS[entity.type] };
    }

    next = response.next_cursor;
  }

  throw new Error("Too many empty content pages.");
}

registerTypeHandler("npc", (entity) => ({
  speaker: entity.id,
  text: "…they look up, then keep walking.",
}));

registerTypeHandler("sign", () => ({
  speaker: "Sign",
  text: "The paint has faded. You can't quite make out what it used to say.",
}));

registerTypeHandler("building", () => ({
  speaker: "You look inside",
  text: "The door is locked. Try again later.",
}));

registerTypeHandler("object", () => ({
  speaker: "You look closer",
  text: "Just an old bench. Someone's carved their initials into it.",
}));

registerHandler("train-station", () => ({
  speaker: "Station Attendant",
  text: "Line's not running yet — check back once we've laid track to the next town.",
}));
