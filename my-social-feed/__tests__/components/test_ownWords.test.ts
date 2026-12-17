import { ownWords, withoutQuotations } from "@/components/ownWords";

const words = (html: string) => ownWords(html).replace(/[\s.]+/g, " ").trim();

describe("ownWords", () => {
  it.each([
    ["<p>Mine.</p><blockquote><p>Theirs.</p></blockquote><p>Mine too.</p>", "Mine Mine too"],
    ["<blockquote>a<blockquote>b</blockquote>c</blockquote>mine", "mine"],
    ["<p>I read <cite>Their Title</cite> and <q>their line</q> twice</p>", "I read and twice"],
    ["<p>Run <code>delve()</code></p><PRE class='x'>delve</PRE>", "Run"],
    ["<p>He said “their words” to me</p>", "He said to me"],
    ["<p>He said &ldquo;their words&rdquo; to me</p>", "He said to me"],
    ['<p>He said "their <em>own</em> words", then left</p>', "He said , then left"],
    ["<p>He said ‘they don’t know’ to me</p>", "He said to me"],
    ["</blockquote><p>mine</p>", "mine"],
    ["", ""],
  ])("reads %j", (html, expected) => {
    expect(words(html)).toBe(expected);
  });

  it.each([
    '<p>A 5" pipe and a 6" pipe</p>',
    "<p>It's what the players' union wanted</p>",
    '<p class="lead" title="x">Plain</p>',
    '<p>An "unclosed quote</p><p>stops at its paragraph" here</p>',
  ])("keeps every word of %j", (html) => {
    expect(words(html)).toBe(html.replace(/<[^>]+>/g, " ").replace(/[\s.]+/g, " ").trim());
  });

  it("drops a reference list up to the next heading of its level", () => {
    const html = "<h2>Story</h2><p>Mine</p><h2><b>References</b>:</h2><h3>Books</h3><p>Theirs</p><h2>After</h2><p>Mine too</p>";
    expect(words(html)).toBe("Story Mine References : After Mine too");
  });

  it("keeps a section that only mentions sources", () => {
    expect(words("<h2>Sources of joy</h2><p>Mine</p>")).toBe("Sources of joy Mine");
  });

  it.each(['"', "\u2018", "<blockquote>", "<q", "<h2>", ' "a'])("stays fast on %j pasted 50,000 times", (text) => {
    const started = Date.now();
    ownWords(text.repeat(50_000));
    expect(Date.now() - started).toBeLessThan(2_000);
  });
});

it("withoutQuotations leaves a gap, so the words around don't join", () => {
  expect(withoutQuotations('a testament "x" to')).toBe("a testament  .  to");
});
