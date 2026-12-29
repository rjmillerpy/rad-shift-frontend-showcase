"use client";

import Link from "next/link";
import type { QuotedPost } from "@/types/post";
import BlackpillBadge from "@/components/BlackpillBadge";
import { QuotedBrief } from "@/components/feedMode/BriefText";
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


  return (
    <Link
      className="rs-quote"
      href={`/post/${quotedPost.id}`}
      onClick={(event) => event.stopPropagation()}
    >
      <Surface surfaceRole="well" className="rs-inset">
        <strong>Quoting <span className="keep-case">@{quotedPost.username}</span></strong>
        <BlackpillBadge blackpill={quotedPost.blackpill} linked={false} />
        <div className="rs-quote-copy">❝<QuotedBrief quoted={quotedPost} limit={full ? undefined : QUOTE_TRUNCATE_AT} />❞</div>
      </Surface>
    </Link>
  );
}
