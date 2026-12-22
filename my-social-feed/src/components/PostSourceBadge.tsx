"use client";

import type { PostSourceMetadata } from "@/types/post";

type Props = {
  source: PostSourceMetadata;
};

export default function PostSourceBadge({ source }: Props) {
  if (!source?.label) return null;

  if (source.url) {
    return (
      <a
        className="rs-source rs-link keep-case"
        href={source.url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={(event) => event.stopPropagation()}
      >
        {source.label}
      </a>
    );
  }

  return <span className="rs-source keep-case">{source.label}</span>;
}
