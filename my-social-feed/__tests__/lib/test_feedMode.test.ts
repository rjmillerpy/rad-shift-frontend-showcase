import { feedModeOf } from "@/lib/feedMode";

describe("feedModeOf", () => {
  it.each([
    ["/ledger", "ledger"],
    ["/amble/town", "amble"],
    ["/post/12", "post"],
    ["/", null],
    ["/settings", null],
  ])("%s is %s", (path, mode) => {
    expect(feedModeOf(path)).toBe(mode);
  });
});
