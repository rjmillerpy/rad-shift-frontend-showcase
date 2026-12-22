import type { MatcherFunction } from "@testing-library/react";

const normalise = (text: string | null) => (text ?? "").replace(/\s+/g, " ").trim();

/**
 * A text matcher for copy that is split across nested elements, such as a
 * `<span className="keep-case">` around a username or acronym. It matches the
 * innermost element whose whole text content reads `expected`, so
 * `getByText(fullText("Quoting @bob"))` finds `<strong>Quoting <span>@bob</span></strong>`.
 */
export function fullText(expected: string | RegExp): MatcherFunction {
  const matches = (text: string) =>
    // nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp - a test's own regex, rebuilt without the g flag
    typeof expected === "string" ? text === expected : new RegExp(expected.source, expected.flags.replace("g", "")).test(text);
  return (_content, element) => {
    if (!element || !matches(normalise(element.textContent))) return false;
    return !Array.from(element.children).some((child) => matches(normalise(child.textContent)));
  };
}
