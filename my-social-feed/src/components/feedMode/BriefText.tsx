/**
 * The React twins of postSafety's brief-view strings. The site's own words
 * follow the lower-case UI, with acronyms in capitals, while what the
 * author wrote (their words, their warning) keeps its case in a keep-case span.
 */
import { clipText } from "@/lib/clipText";
import type { Post } from "@/types/post";
import { AI_TAG, WARNING_PREFIX, isAiLabelled } from "./postSafety";

type Labelled = Pick<Post, "content_warning" | "ai_label">;

function clip(text: string, limit?: number): string {
  return limit === undefined ? text : clipText(text, limit);
}

/** "content warning: …" with the author's warning in its own case. */
export function WarningLabel({ warning }: Readonly<{ warning: string }>) {
  return <>{WARNING_PREFIX} <span className="keep-case">{warning}</span></>;
}

/** What a brief view may print for the post: its words (or the given excerpt), or its warning. */
export function BriefText({ post, text, limit }: Readonly<{ post: Labelled; text: string; limit?: number }>) {
  if (post.content_warning) return <WarningLabel warning={clip(post.content_warning, limit)} />;
  return <span className="keep-case">{clip(text, limit)}</span>;
}

/** The AI tag, which is all literal case ("AI-generated"). */
export function AiTag({ brackets = false }: Readonly<{ brackets?: boolean }>) {
  return <span className="keep-case">{brackets ? `[${AI_TAG}]` : AI_TAG}</span>;
}

/** What a quote of another post shows: its tag if AI-labelled, then its brief text. */
export function QuotedBrief({ quoted, limit }: Readonly<{ quoted: Labelled & Pick<Post, "text">; limit?: number }>) {
  return (
    <>
      {isAiLabelled(quoted) && <><AiTag brackets />{" "}</>}
      <BriefText post={quoted} text={quoted.text} limit={limit} />
    </>
  );
}
