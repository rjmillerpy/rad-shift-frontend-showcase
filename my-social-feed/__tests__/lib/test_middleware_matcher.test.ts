/**
 * @jest-environment node
 */
import { config, STATIC_SKIP } from "../../src/middleware";

// Next compiles the matcher like path-to-regexp; the part that matters is the
// negative lookahead, so test it as a plain regular expression.
const runs = (path: string) => new RegExp(`^${STATIC_SKIP}$`).test(path);

describe("which requests get the Content-Security-Policy", () => {
  it("is the pattern the middleware actually uses", () => {
    expect(config.matcher[0].source).toBe(STATIC_SKIP);
  });

  it("covers pages, including usernames with dots", () => {
    for (const path of ["/", "/rules", "/profile/john.doe", "/profile/a.b.c", "/post/12", "/amble"]) {
      expect(runs(path)).toBe(true);
    }
  });

  it("skips static files", () => {
    for (const path of ["/_next/static/chunks/main.js", "/favicon.ico", "/like.png", "/softtouch/samples.css", "/fonts/x.woff2"]) {
      expect(runs(path)).toBe(false);
    }
  });
});
