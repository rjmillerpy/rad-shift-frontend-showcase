import { ownWords } from "../ownWords";

test("an unclosed, very long tag doesn't stall reading a post", () => {
  const start = performance.now();
  ownWords(`<${"a".repeat(200_000)}`);
  expect(performance.now() - start).toBeLessThan(2000);
});
