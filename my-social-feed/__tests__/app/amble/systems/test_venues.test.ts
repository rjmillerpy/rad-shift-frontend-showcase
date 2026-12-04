import { findVenue, modeByKey, venueFor } from "@/app/amble/systems/venues";
import { TOWN } from "@/app/amble/data/town";
import type { Venue } from "@/app/amble/data/townTypes";

const radio: Venue = { entityId: "radio", mode: "radio", speaker: "Radio", line: "Static.", action: "Listen" };

describe("modeByKey", () => {
  it("finds a mode by key, or null", () => {
    expect(modeByKey("tarot")?.path).toBe("/tarot");
    expect(modeByKey("nope")).toBeNull();
  });
});

describe("findVenue", () => {
  it("finds the venue at an anchor, with its mode", () => {
    expect(findVenue([radio], "radio")).toEqual({ venue: radio, mode: modeByKey("radio") });
  });

  it("is null for an anchor that isn't a venue, or a venue naming no mode", () => {
    expect(findVenue([radio], "bench")).toBeNull();
    expect(findVenue([{ ...radio, mode: "gone" }], "radio")).toBeNull();
  });
});

describe("venueFor", () => {
  it("reads this build's town", () => {
    const [first] = TOWN.venues;
    expect(venueFor(first.entityId)?.venue).toBe(first);
  });
});
