import {
  DEFAULT_MATERIAL,
  DEFAULT_THEME,
  MATERIALS,
  THEMES,
  getMaterial,
  getTheme,
  resolveMaterial,
  resolveTheme,
} from "@/lib/softtouch/materials";

describe("Soft Touch registry", () => {
  it("preserves the approved material order", () => {
    expect(MATERIALS.map(({ id }) => id)).toEqual([
      "rubber", "felt", "leather", "glass", "ceramic", "walnut",
      "marble", "paper", "linen", "carbon", "aluminium", "obsidian",
    ]);

    expect(new Set(MATERIALS.map(({ id }) => id)).size).toBe(12);
    expect(getMaterial("linen").name).toBe("Linen bookcloth");
    expect(getMaterial("walnut").family).toBe("metal");
  });

  it("preserves theme order and mood", () => {
    expect(THEMES.map(({ id, mood }) => [id, mood])).toEqual([
      ["plum", "dark"],
      ["graphite", "dark"],
      ["teal", "dark"],
      ["oat", "light"],
      ["lilac", "light"],
      ["tomato", "dark"],
    ]);
    expect(getTheme("lilac").ground).toBe("#ebe8fa");
  });

  it.each([undefined, null, "", "removed", "constructor", "__proto__", 42])(
    "rejects invalid material and theme values %p",
    (value) => {
      expect(resolveMaterial(value)).toBe(DEFAULT_MATERIAL);
      expect(resolveTheme(value)).toBe(DEFAULT_THEME);
    },
  );

  it("uses the system preference only for an absent theme", () => {
    expect(resolveTheme(null, true)).toBe("oat");
    expect(resolveTheme(null, false)).toBe("plum");
    expect(resolveTheme("removed", true)).toBe("plum");
    expect(resolveTheme("graphite", true)).toBe("graphite");
    expect(resolveMaterial("aluminium")).toBe("aluminium");
  });
});
