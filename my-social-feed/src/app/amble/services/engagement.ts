import api from "@/lib/api";
import { z } from "zod";
import { AMBLE_ENGAGEMENT_EVENT, API_TIMEOUT_MS } from "../data/constants";
import { assertReader, readerAccount } from "../systems/feedSlots";

export type EngagementKind = "like" | "repost" | "save";

export type LikeResult = {
  likes: number;
  liked_by_me: boolean;
};

export type RepostResult = {
  reposts: number;
  reposted_by_me: boolean;
};

export type SaveResult = {
  saves: number;
  saved_by_me: boolean;
};

const Count = z.number().int().nonnegative();

const LikeResponse = z.object({
  likes: Count,
  action: z.string().min(1),
});

const RepostResponse = z.object({
  reposts: Count,
  action: z.string().min(1),
});

const SaveResponse = z.object({
  saves: Count,
  action: z.string().min(1),
});

async function toggle(kind: EngagementKind, postId: number): Promise<unknown> {
  const account = readerAccount();
  assertReader(account);

  const config = {
    timeout: API_TIMEOUT_MS,
    seenAccount: account,
  };

  const response = await api.post(`/posts/${kind}/${postId}`, undefined, config);
  assertReader(account);

  return response.data;
}

function emitEngaged(kind: EngagementKind, postId: number): void {
  if (typeof window === "undefined") return;

  window.dispatchEvent(
    new CustomEvent(AMBLE_ENGAGEMENT_EVENT, { detail: { kind, postId } }),
  );
}

export async function toggleLike(postId: number): Promise<LikeResult> {
  const data = LikeResponse.parse(await toggle("like", postId));

  const result = {
    likes: data.likes,
    liked_by_me: data.action === "liked",
  };

  emitEngaged("like", postId);
  return result;
}

export async function toggleRepost(postId: number): Promise<RepostResult> {
  const data = RepostResponse.parse(await toggle("repost", postId));

  const result = {
    reposts: data.reposts,
    reposted_by_me: data.action === "re-posted",
  };

  emitEngaged("repost", postId);
  return result;
}

export async function toggleSave(postId: number): Promise<SaveResult> {
  const data = SaveResponse.parse(await toggle("save", postId));

  const result = {
    saves: data.saves,
    saved_by_me: data.action === "saved",
  };

  emitEngaged("save", postId);
  return result;
}

export async function reportPost(
  postId: number,
  reason: string,
): Promise<void> {
  const account = readerAccount();
  assertReader(account);

  const config = {
    timeout: API_TIMEOUT_MS,
    seenAccount: account,
  };

  await api.post(`/posts/report/${postId}`, { reason }, config);
  assertReader(account);
}
