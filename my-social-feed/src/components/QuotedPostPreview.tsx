"use client";

import Link from "next/link";
import type { QuotedPost } from "@/types/post";
import { quotedBrief } from "@/components/feedMode/postSafety";
import { Surface } from "@/components/softtouch/Surface";

type Props = {
  quotedPost: QuotedPost;
  full?: boolean;
};

const QUOTE_TRUNCATE_AT = 160;

export default function QuotedPostPreview({ quotedPost, full = false }: Props) {
  const text = quotedBrief(quotedPost);
  const preview = !full && text.length > QUOTE_TRUNCATE_AT
    ? `${text.slice(0, QUOTE_TRUNCATE_AT)}…`
    : text;

  return (
    <Link
      className="rs-quote"
      href={`/post/${quotedPost.id}`}
      onClick={(event) => event.stopPropagation()}
    >
      <Surface surfaceRole="well" className="rs-inset">
        <strong>Quoting @{quotedPost.username}</strong>
        <div className="rs-quote-copy">❝{preview}❞</div>
      </Surface>
    </Link>
  );
}
