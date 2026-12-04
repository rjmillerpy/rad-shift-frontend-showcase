import { AWNINGS, TRADES, shopNameFor, storefront, tradeOf } from "@/app/window-shopping/storefronts";

describe("tradeOf", () => {
  it.each([
    ["Finished a great novel, back to the library", "Books"],
    ["New album on vinyl today", "Records"],
    ["Baked bread and made coffee", "Bakery"],
    ["Nothing in particular", "General Store"],
  ])("files %j under %s", (text, trade) => {
    expect(tradeOf(text)).toBe(trade);
  });

  it("goes by the trade with the most matching words, ties to the earlier", () => {
    expect(tradeOf("a song about bread and cake")).toBe("Bakery");
    expect(tradeOf("a book and a song")).toBe("Books");
  });

  it("matches whole words only", () => {
    expect(tradeOf("bookkeeping")).toBe("General Store");
  });

  it("ends with a catch-all that has no words", () => {
    expect(TRADES[TRADES.length - 1].words).toEqual([]);
  });
});

describe("storefront", () => {
  it("names the shop for its poster and trade, with an awning that stays put", () => {
    const post = { id: 7, username: "ada", text: "reading a book", content_warning: null };
    const shop = storefront(post);
    expect(shop.shopName).toBe("Ada's Books");
    expect(AWNINGS).toContain(shop.awning);
    expect(storefront(post).awning).toBe(shop.awning);
  });

  it("keeps a warned post's words out of the shop's name", () => {
    expect(storefront({ id: 1, username: "ada", text: "reading a book", content_warning: "spoilers" }).trade).toBe("General Store");
  });

  it("capitalises the name", () => {
    expect(shopNameFor("bo", "Games")).toBe("Bo's Games");
  });
});
