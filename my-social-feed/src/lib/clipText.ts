const graphemes = typeof Intl.Segmenter === "function"
  ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
  : undefined;

/** Clip a preview at a word boundary when it retains at least 60% of the limit. */
export function clipText(text: string, max: number): string {
  if (text.length <= max) return text;
  if (max <= 0) return "…";

  const minimum = max * 0.6;
  let end = max;
  while (end >= minimum && !/\s/.test(text[end])) {
    end -= 1;
  }

  if (end < minimum) {
    // Keep compound emoji intact where supported, and always protect
    // surrogate pairs in browsers without Intl.Segmenter.
    end = graphemes?.segment(text).containing(max)?.index ?? max;
    if (/[\uD800-\uDBFF]/.test(text.charAt(end - 1))) {
      end -= 1;
    }
  }

  return text.slice(0, end).replace(/[\s,;:–—…]+$/, "") + "…";
}
