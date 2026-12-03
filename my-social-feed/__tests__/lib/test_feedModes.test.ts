import { FEED_MODE_LIST } from "@/lib/feedModes";
import { FEED_MODES } from "@/lib/feedMode";

describe("FEED_MODE_LIST", () => {
  it("gives each mode its own key, served at /<key>", () => {
    const keys = FEED_MODE_LIST.map((m) => m.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const mode of FEED_MODE_LIST) expect(mode.path).toBe(`/${mode.key}`);
  });

  it("counts every mode in analytics", () => {
    for (const mode of FEED_MODE_LIST) expect(FEED_MODES.has(mode.key)).toBe(true);
  });

  it("includes Newspaper, the first mode built on the framework", () => {
    expect(FEED_MODE_LIST.map((m) => m.key)).toContain("newspaper");
  });
});
