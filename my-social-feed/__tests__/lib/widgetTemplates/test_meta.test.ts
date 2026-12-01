import { CATEGORY_META } from "@/lib/widgetTemplates/meta";
import { CATEGORY_MAP } from "@/lib/widgetTemplates/types";

describe("CATEGORY_META", () => {
  it("describes exactly the categories the API knows", () => {
    expect(Object.keys(CATEGORY_META).sort()).toEqual(Object.values(CATEGORY_MAP).sort());
  });

  it.each(Object.entries(CATEGORY_META))("%s has an emoji and a description", (_category, meta) => {
    expect(meta.emoji.trim()).not.toBe("");
    expect(meta.emoji).toMatch(/\p{Extended_Pictographic}/u);
    expect(meta.description.trim().length).toBeGreaterThan(10);
  });

  it.each(["emoji", "description"] as const)("gives every category a distinct %s", (field) => {
    const values = Object.values(CATEGORY_META).map((meta) => meta[field]);
    expect(new Set(values).size).toBe(values.length);
  });
});
