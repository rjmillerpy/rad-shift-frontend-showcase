import { DEAL_AHEAD, RANKS, SUITS, cardFace, needsMore, nextCard, previousCard } from "@/app/deck/cards";

describe("cardFace", () => {
  it("is the same card for the same post, red for hearts and diamonds", () => {
    const face = cardFace({ id: 3 });
    expect(cardFace({ id: 3 })).toEqual(face);
    expect(SUITS).toContain(face.suit);
    expect(RANKS).toContain(face.rank);
    expect(face.red).toBe(face.suit === "♥" || face.suit === "♦");
  });

  it("deals every suit across a feed", () => {
    expect(new Set(Array.from({ length: 60 }, (_, id) => cardFace({ id }).suit)).size).toBe(4);
  });
});

describe("moving through the deck", () => {
  it("stops at both ends", () => {
    expect(nextCard(0, 3)).toBe(1);
    expect(nextCard(2, 3)).toBe(2);
    expect(previousCard(0)).toBe(0);
    expect(previousCard(2)).toBe(1);
  });

  it("asks for more cards when the hand runs low", () => {
    expect(needsMore(10 - DEAL_AHEAD, 10, true)).toBe(true);
    expect(needsMore(0, 10, true)).toBe(false);
    expect(needsMore(9, 10, false)).toBe(false);
  });
});
