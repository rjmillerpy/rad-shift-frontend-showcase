"use client";

import Link from "next/link";
import type { QuotedPost } from "@/types/post";
import { quotedBrief } from "@/components/feedMode/postSafety";
import { Surface } from "@/components/softtouch/Surface";

type Props = {
  quotedPost?: QuotedPost | null;
  full?: boolean;
  unavailable?: boolean;
};

const QUOTE_TRUNCATE_AT = 160;

export default function QuotedPostPreview({
  quotedPost, full = false, unavailable = false,
}: Props) {
  if (unavailable) {
    return (
      <Surface surfaceRole="well" className="rs-inset rs-unavailable" role="note">
        <span className="rs-small">This post isn&apos;t available</span>
      </Surface>
    );
  }

  if (!quotedPost) return null;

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
