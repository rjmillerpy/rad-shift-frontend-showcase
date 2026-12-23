"use client";

import { createContext, type ReactNode } from "react";
import type { PostCardProps } from "@/components/PostCard";
import type { Interactions } from "./SafePost";

export type CardProps = PostCardProps;

export type OtherSidePlacement = {
  afterId: number;
  render: (interactions: Interactions) => ReactNode;
};

export const OtherSideSlot = createContext<OtherSidePlacement | null>(null);

export function otherSideAnchor(
  posts: readonly { id: number }[],
  selfManaged: boolean,
  path: string,
) {
  if (selfManaged || /(?:^|\/)ledger(?:\/|$)/i.test(path)) return null;
  return posts[19]?.id ?? null;
}
