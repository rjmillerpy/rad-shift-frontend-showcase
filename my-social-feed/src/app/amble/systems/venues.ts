/**
 * Which feed mode, if any, an anchor opens (data/townTypes.ts Venue). Pure
 * lookups over the town's venue list and the app's list of modes.
 */
import { FEED_MODE_LIST, type FeedModeInfo } from "@/lib/feedModes";
import { TOWN } from "../data/town";
import type { Venue } from "../data/townTypes";

export type OpenVenue = { venue: Venue; mode: FeedModeInfo };

export function modeByKey(key: string): FeedModeInfo | null {
  return FEED_MODE_LIST.find((m) => m.key === key) ?? null;
}

/** The venue at an anchor, with its mode; null if the anchor isn't one or names no mode. */
export function findVenue(venues: ReadonlyArray<Venue>, entityId: string): OpenVenue | null {
  const venue = venues.find((v) => v.entityId === entityId);
  const mode = venue ? modeByKey(venue.mode) : null;
  return venue && mode ? { venue, mode } : null;
}

/** The venue at an anchor in this build's town. */
export function venueFor(entityId: string): OpenVenue | null {
  return findVenue(TOWN.venues, entityId);
}
