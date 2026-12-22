import {
  AmbleContentResponseSchema,
  type AmbleContentResponse,
} from "../data/schema";
import { ambleGet } from "../lib/api";
import { assertReader, readerAccount } from "../systems/feedSlots";
import { fetchStubContent } from "./content-stub";

const ENDPOINT_BASE = "/amble/content";

export const USE_STUB = false;

/**
 * An explicit cursor identifies a replayable page. A cursorless request
 * resumes and advances the server's saved reading position, so it gets
 * exactly one HTTP attempt.
 */
export async function fetchEntityContent(
  entityId: string,
  cursor: string | null,
): Promise<AmbleContentResponse> {
  const explicitCursor = cursor || null;

  if (USE_STUB) return fetchStubContent(entityId, explicitCursor);

  const account = readerAccount();
  assertReader(account);

  const query = explicitCursor === null
    ? ""
    : `?cursor=${encodeURIComponent(explicitCursor)}`;

  const data = await ambleGet<unknown>(
    `${ENDPOINT_BASE}/${encodeURIComponent(entityId)}${query}`,
    entityId,
    {
      account,
      checkReader: () => assertReader(account),
      replayable: explicitCursor !== null,
    },
  );

  assertReader(account);

  const parsed = AmbleContentResponseSchema.parse(data);

  if (parsed.entity_id !== entityId) {
    throw new Error("Content belongs to a different location.");
  }

  if (explicitCursor !== null && parsed.next_cursor === explicitCursor) {
    throw new Error("The reading cursor did not advance.");
  }

  return parsed;
}
