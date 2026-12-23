import { clipText } from "../clipText";

describe("clipText", () => {
  it("preserves short text, including punctuation and whitespace", () => {
    expect(clipText("Hello, ", 20)).toBe("Hello, ");
    expect(clipText("", 10)).toBe("");
  });

  it("preserves text exactly at the limit", () => {
    expect(clipText("Hello", 5)).toBe("Hello");
  });

  it("drops a partial word and accepts whitespace exactly at the limit", () => {
    expect(clipText("a small bird", 9)).toBe("a small…");
    expect(clipText("red blue sky", 8)).toBe("red blue…");
  });

  it("accepts a boundary at 60% and hard-cuts below it", () => {
    expect(clipText("planet\tblue", 10)).toBe("planet…");
    expect(clipText("small balloon", 10)).toBe("small ball…");
  });

  it("hard-cuts one oversized word", () => {
    expect(clipText("abcdefghijklmnop", 8)).toBe("abcdefgh…");
  });

  it.each([",", ";", ":", "–", "—", "…"])(
    "removes trailing %s and whitespace before adding one ellipsis",
    (mark) => {
      expect(clipText(`headline${mark}   break`, 12)).toBe("headline…");
    },
  );

  it("never splits a surrogate pair at the boundary", () => {
    expect(clipText("a😀bc", 2)).toBe("a…");
    expect(clipText("a😀bc", 3)).toBe("a😀…");
  });

  it("stays within max + 1 including the ellipsis", () => {
    for (const text of ["one two three", "abcdefghijkl", "a😀bc", "hello, — world"]) {
      for (let max = 0; max <= text.length; max += 1) {
        const result = clipText(text, max);
        expect(result.length).toBeLessThanOrEqual(max + 1);
        expect(Array.from(result).length).toBeLessThanOrEqual(max + 1);
      }
    }
  });
});
