import { SPECIES, careOf, glyphOf, speciesOf, stageOf } from "@/app/garden/plants";

const NOW = 1_800_000_000;
const plant = (care: Partial<{ likes: number; reposts: number; saves: number; replies_count: number }>, age = 2 * 86_400) =>
  ({ likes: 0, reposts: 0, saves: 0, replies_count: 0, ...care, unix_timestamp: NOW - age });

describe("careOf", () => {
  it("counts likes, saves and replies once and reposts twice", () => {
    expect(careOf(plant({ likes: 1, reposts: 2, saves: 3, replies_count: 4 }))).toBe(12);
  });
});

describe("stageOf", () => {
  it.each([
    [plant({}, 60), "Seed"],
    [plant({}), "Sprout"],
    [plant({ likes: 1 }, 60), "Sprout"],
    [plant({ likes: 2 }), "Bud"],
    [plant({ likes: 6 }), "Bloom"],
    [plant({ reposts: 10 }), "Tree"],
  ])("grows to the right stage", (post, stage) => {
    expect(stageOf(post, NOW)).toBe(stage);
  });
});

describe("speciesOf and glyphOf", () => {
  it("gives a post the same kind of plant always, shown by stage", () => {
    expect(speciesOf(3)).toBe(speciesOf(3));
    expect(SPECIES).toContain(speciesOf(3));
    const s = SPECIES[0];
    expect(["Seed", "Sprout", "Bud", "Bloom", "Tree"].map((st) => glyphOf(s, st as never))).toEqual(["🌰", "🌱", "🌿", s.bloom, "🌳"]);
  });
});
