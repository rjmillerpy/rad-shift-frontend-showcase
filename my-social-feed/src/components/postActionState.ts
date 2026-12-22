import type { Post } from "@/types/post";
import { hasExpandableMetadata } from "@/components/PostMetadataExpansion";

/** Shared post state for every PostActions presentation. */
export function postActionState(post: Post) {
  return {
    postId: post.id,
    posterUsername: post.username,
    videoUrl: post.video_url || undefined,
    audioUrl: post.audio_url || undefined,
    likedByMe: post.liked_by_me,
    repostedByMe: post.reposted_by_me,
    savedByMe: post.saved_by_me,
    laughedByMe: post.laughed_by_me,
    isMe: post.is_me,
    reactions: post.reactions,
    myReaction: post.my_reaction,
    counts: {
      likes: post.likes,
      reposts: post.reposts,
      shares: post.shares,
      saves: post.saves,
      laughs: post.laughs ?? 0,
      replies: post.replies_count ?? 0,
      quotes: post.quotes_count ?? 0,
      slop: post.slop_count ?? 0,
    },
    hasMetadata: hasExpandableMetadata(post.post_metadata),
    captureElementId: `post-${post.id}`,
  };
}
