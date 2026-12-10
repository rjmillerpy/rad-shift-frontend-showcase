/** Profile themes in the browser: the same contrast rules as the server. */
import {
  DEFAULT_THEME, FONT_LABELS, FONT_STACKS, contrastRatio, isHexColour, relativeLuminance,
  safeTheme, themeProblems, themeVariables,
} from "@/lib/profileTheme";
import type { ProfileTheme } from "@/types/profile";

const THEME: ProfileTheme = { background: "#1b1030", card: "#fff8ee", text: "#2a1d12", accent: "#a3341c", font: "typewriter" };

describe("contrast", () => {
  test.each([["#000000", 0], ["#ffffff", 1]])("luminance of %s is %d", (colour, value) => {
    expect(relativeLuminance(colour)).toBeCloseTo(value);
  });

  test.each([
    ["#000000", "#ffffff", 21],
    ["#ffffff", "#000000", 21],
    ["#777777", "#777777", 1],
    ["#767676", "#ffffff", 4.54],
  ])("%s on %s is %d:1", (first, second, ratio) => {
    expect(contrastRatio(first, second)).toBeCloseTo(ratio, 2);
  });
});

describe("themeProblems", () => {
  test("a readable theme passes", () => {
    expect(themeProblems(THEME)).toEqual([]);
    expect(themeProblems(DEFAULT_THEME)).toEqual([]);
  });

  test("names faint text and a faint accent, as the server does", () => {
    const problems = themeProblems({ ...THEME, text: "#fff0e0", accent: "#ffeedd" });
    expect(problems).toEqual([
      "The text colour needs more contrast with the card colour (at least 4.5:1)",
      "The accent colour needs more contrast with the card colour (at least 3:1)",
    ]);
  });
});

describe("safe values only", () => {
  test.each(["#abcdef", "#ABCDEF"])("%s is a colour", (value) => expect(isHexColour(value)).toBe(true));
  test.each(["red", "#fff", "#abcdefg", "#abcdef;}", "", null, 12])("%p is not", (value) => {
    expect(isHexColour(value)).toBe(false);
  });

  test("a malformed theme falls back to the default look", () => {
    expect(safeTheme({ ...THEME, card: "url(javascript:alert(1))" })).toBe(DEFAULT_THEME);
    expect(safeTheme({ ...THEME, font: "comic" as ProfileTheme["font"] })).toBe(DEFAULT_THEME);
    expect(safeTheme({ ...THEME, font: "constructor" as ProfileTheme["font"] })).toBe(DEFAULT_THEME);
    expect(safeTheme(null)).toBe(DEFAULT_THEME);
    expect(safeTheme(THEME)).toBe(THEME);
  });

  test("CSS variables carry the theme", () => {
    expect(themeVariables(THEME)).toEqual({
      "--profile-bg": "#1b1030",
      "--profile-card": "#fff8ee",
      "--profile-text": "#2a1d12",
      "--profile-accent": "#a3341c",
      "--profile-font": FONT_STACKS.typewriter,
    });
  });

  test("every font has a label and uses only fonts already on the device", () => {
    expect(Object.keys(FONT_LABELS).sort()).toEqual(Object.keys(FONT_STACKS).sort());
    for (const stack of Object.values(FONT_STACKS)) expect(stack).not.toMatch(/url\(|@import/);
  });
});
