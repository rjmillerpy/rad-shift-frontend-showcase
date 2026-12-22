// The writer's own words in a post: its text without what it quotes or cites.
// Checks on how something is written run on this, so quoting a source that
// says "delve" doesn't count against the person quoting it.

/** Elements that hold someone else's words, or code. */
const QUOTED = new Set(["blockquote", "q", "cite", "code", "pre"]);
/** Inline elements: a quotation can run on through these, but not into another block. */
const INLINE = new Set(["a", "abbr", "b", "em", "i", "mark", "s", "small", "span", "strong", "sub", "sup", "u"]);
const REFERENCE_HEADING = /^(?:references|sources|bibliography|works cited|citations|further reading|footnotes|endnotes)\s*:?$/i;

// [^<>] and the quote marks excluded inside each pair keep these linear on hostile text.
const TAG = /<(\/?)([a-z][a-z0-9]*)(?:[^a-z0-9<>][^<>]*)?>/gi;
const DOUBLE_QUOTED = /(?<![^\s([\u2014\u2013-])["\u201c][^"\u201c\u201d\n]{1,1000}["\u201d](?![a-z])/gi;
const SINGLE_QUOTED = /(?<![^\s([\u2014\u2013-])\u2018(?:[^\u2018\u2019\n]|\u2019(?=[a-z])){1,1000}\u2019(?![a-z])/gi;
// Stands in for a quotation, so the words around it don't join into a phrase.
const GAP = " . ";

/** `text` without anything in quotation marks. Straight single quotes stay: they're mostly apostrophes. */
export function withoutQuotations(text: string): string {
  return text
    .replace(/&(?:quot|ldquo|rdquo|#34|#8220|#8221);/g, '"')
    .replace(/&(?:lsquo|#8216);/g, "\u2018")
    .replace(/&(?:rsquo|#8217);/g, "\u2019")
    .replace(DOUBLE_QUOTED, GAP)
    .replace(SINGLE_QUOTED, GAP);
}

/**
 * The post's text without block quotes, quotation marks, cited titles, code
 * and reference lists (from a "References" or "Sources" heading to the next
 * heading of the same level or higher).
 */
export function ownWords(html: string): string {
  let kept = "";
  let quoteDepth = 0;
  let referencesLevel = 0; // the heading level of the reference list we're in; 0 = not in one
  let headingStart = -1;
  let last = 0;
  const keep = (text: string) => {
    if (quoteDepth === 0 && referencesLevel === 0) kept += text;
  };
  const read = (until?: number) => keep(html.slice(last, until).replace(/\s+/g, " "));

  for (const tag of html.matchAll(TAG)) {
    read(tag.index);
    last = tag.index + tag[0].length;
    const closing = tag[1] === "/";
    const name = tag[2].toLowerCase();
    if (QUOTED.has(name)) {
      quoteDepth = closing ? Math.max(0, quoteDepth - 1) : quoteDepth + 1;
      keep(GAP);
    } else if (/^h[1-6]$/.test(name)) {
      const level = Number(name[1]);
      if (!closing) {
        if (level <= referencesLevel) referencesLevel = 0;
        keep("\n");
        headingStart = kept.length;
      } else {
        if (headingStart >= 0 && REFERENCE_HEADING.test(kept.slice(headingStart).trim())) referencesLevel = level;
        headingStart = -1;
        keep("\n");
      }
    } else {
      keep(INLINE.has(name) ? " " : "\n");
    }
  }
  read();
  return withoutQuotations(kept);
}
