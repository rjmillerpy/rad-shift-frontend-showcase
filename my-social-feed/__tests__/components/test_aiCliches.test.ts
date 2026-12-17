import { findAiCliches, findAiClichesInPost, WATCHED_MIN_DISTINCT } from "@/components/aiCliches";

describe("findAiCliches", () => {
  // The phrases the two older lists held, except those now counted as academic.
  it.each([
    "delve", "groundbreaking", "game-changer", "in a world where",
    "at the end of the day", "when all is said and done", "needless to say", "it goes without saying", "in today's fast-paced",
    "in this day and age", "a testament to", "the landscape of", "navigate the complexities", "harness the power",
    "pave the way", "foster a sense of", "a myriad of", "cutting-edge",
    "paradigm shift", "holistic approach", "deep dive", "unlock the potential", "seamless",
    "revolutionize",
  ])("still catches %j", (phrase) => {
    expect(findAiCliches(`We think ${phrase} matters here.`)).not.toEqual([]);
  });

  it.each([
    ["We are revolutionizing it", "revolutionizing"],
    ["DELVING into this", "delving"],
    ["In today\u2019s fast-paced world", "in today's fast-paced"],
    ["In today&rsquo;s fast-paced world", "in today's fast-paced"],
    ["a\u00a0myriad  of it", "a myriad of"],
    ["a cutting\u2011edge phone", "cutting-edge"],
    ["The town stands as a testament to grit", "testament to"],
    ["a rich tapestry of sounds", "tapestry of"],
    ["In conclusion, we lost", "in conclusion,"],
    ["It's not just a game, it's a way of life", "it's not just a game, it's"],
    ["This isn't just about money. It's", null],
    ["Whether you're a seasoned chef or a beginner", "whether you're a seasoned chef or a"],
    ["I couldn't help but feel sad", "couldn't help but feel"],
    ["Here's the kicker: nobody came", "here's the kicker:"],
    ["As an AI language model, I", "as an ai language model"],
    ["Dear [Your Name], hello", "[your name"],
    ["I hope this email finds you well", "i hope this email finds you well"],
  ])("reads %j", (text, expected) => {
    if (expected === null) expect(findAiCliches(text)).toEqual([]);
    else expect(findAiCliches(text)).toContain(expected);
  });

  it.each([
    "this is a normal sentence about cats",
    "We utilize a robust estimator, and state-of-the-art models agree.",
    "In summary, these results shed light on sleep.",
    "The goalkeeper had a crucial save and the crowd was vibrant.",
    "He moved to the new landscape office last spring.",
    "Not just the kids; we all cried.",
    "I shed a tear, then turned a light on.",
    "Her name is Delvette and she sells robusta coffee.",
    "The set includes [name], a stage and the sound desk.",
    "",
  ])("leaves %j alone", (text) => {
    expect(findAiCliches(text)).toEqual([]);
  });

  describe("ordinary words AI overuses", () => {
    const words = ["crucial", "vibrant", "intricate", "moreover", "resilience"];

    it("flags them once enough different ones pile up", () => {
      expect(words).toHaveLength(WATCHED_MIN_DISTINCT);
      expect(findAiCliches(words.join(" and ")).sort()).toEqual([...words].sort());
    });

    it("ignores one fewer, however often it repeats", () => {
      expect(findAiCliches(`${words.slice(1).join(" ")} `.repeat(5))).toEqual([]);
    });

    it("ignores them spread through a long post", () => {
      expect(findAiCliches(`${words.join(" ")} ${"we played again ".repeat(200)}`)).toEqual([]);
    });
  });

  it("flags academic phrases when they pile up too", () => {
    const text = "We leverage robust, state-of-the-art tools to empower teams and streamline work.";
    expect(findAiCliches(text).sort()).toEqual(["empower", "leverage", "robust", "state-of-the-art", "streamline"]);
  });

  it("lists a repeated phrase once", () => {
    expect(findAiCliches("delve here, delve there")).toEqual(["delve"]);
  });

  it.each(["whether you're a ", "not just about ", "x ", "a"])("stays fast on %j pasted 20,000 times", (text) => {
    const started = Date.now();
    findAiCliches(text.repeat(20_000));
    expect(Date.now() - started).toBeLessThan(2_000);
  });
});

describe("findAiClichesInPost", () => {
  it("checks the title too", () => {
    expect(findAiClichesInPost("Delving into jazz", "<p>Plain text.</p>")).toEqual(["delving"]);
  });

  it("spots the tag chatbots add to links", () => {
    const html = '<a href="https://example.com/?utm_source=chatgpt.com">source</a>';
    expect(findAiClichesInPost("Jazz", html)).toEqual(["utm_source=chatgpt.com"]);
  });

  it("leaves out what the post quotes and cites, in the title too", () => {
    const html = '<p>She said "we must delve deeper".</p><blockquote>A testament to jazz.</blockquote>'
      + "<h2>References</h2><ul><li>Delving into jazz (2019)</li></ul>";
    expect(findAiClichesInPost("What \u201cdelve\u201d tells us", html)).toEqual([]);
  });

  it("still reads the writer's words around a quote", () => {
    expect(findAiClichesInPost("Jazz", '<p>Let me delve into "a testament to jazz".</p>')).toEqual(["delve"]);
  });

  it("passes a clean post", () => {
    expect(findAiClichesInPost("Jazz", "<p>I like it.</p>")).toEqual([]);
  });
});
