import type { Prop } from "./favours";

// Same seven-pixel sprites in Phaser and the two accessible room views.
const sprites: Record<Prop, string[]> = {
  plant: [
    "..ggg..",
    "g.GgG.g",
    "GggGggG",
    ".GGgGG.",
    "rrrrrrr",
    ".rRRRr.",
    ".RRRRR.",
  ],
  lamp: [
    "..yyy..",
    ".yYyYy.",
    ".yYyYy.",
    "yyyyyyy",
    "...b...",
    "...b...",
    ".bbbbb.",
  ],
  books: [
    ".......",
    ".bbbbb.",
    ".bwwwb.",
    "rrrrrr.",
    "rwwwwr.",
    ".GGGGGG",
    ".GwwwwG",
  ],
};

const colors: Record<string, number> = {
  g: 0x79ac54, G: 0x275941, r: 0xcc6743, R: 0x924428,
  y: 0xf6b33d, Y: 0xffed94, b: 0x29435e, w: 0xfff3cf,
};

export function pixels(prop: Prop) {
  return sprites[prop].flatMap((row, y) =>
    [...row].flatMap((letter, x) =>
      letter === "." ? [] : [{ x, y, color: colors[letter] }],
    ),
  );
}
