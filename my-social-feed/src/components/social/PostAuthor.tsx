import Link from "next/link";
import { DEFAULT_AVATAR } from "@/lib/config";
import { proxyIfNeeded } from "@/lib/utils";
import type { Post } from "@/types/post";
import SocialButton from "./SocialButton";
import PostHistory from "./PostHistory";

type Props = {
  post: Post;
  token: string | null;
  onFollowToggle: (username: string, isFollowed: boolean) => void;
};

export default function PostAuthor({ post, token, onFollowToggle }: Props) {
  const followed = Boolean(post.is_followed_by_me);
  const label = followed ? "Unfollow" : "Follow";
  const href = `/profile/${post.username}`;


  return (
    <>
      <header className="rs-byline">
        <Link href={href} className="rs-avatar-link">
          <img
            data-avatar="hex"
            className="rs-avatar"
            width={44}
            height={44}
            alt="Profile"
            crossOrigin="anonymous"
            src={proxyIfNeeded(post.profile_picture_url || DEFAULT_AVATAR)}
          />
        </Link>
        <div className="rs-byline-name">
          <Link className="rs-author keep-case" href={href}>{post.username}</Link>
          <PostHistory key={post.id} post={post} />
        </div>
        {token && post.username !== undefined && !post.is_me && (
          <SocialButton
            className="rs-icon-only"
            treatment="flat"
            icon={followed ? "check" : "plus"}
            pressed={followed}
            title={label}
            aria-label={label}
            onClick={() => onFollowToggle(post.username, followed)}
          />
        )}
      </header>
      {post.reposted_by && post.reposted_by.length > 0 && (
        <p className="rs-small">Reposted by <span className="keep-case">{post.reposted_by.join(", ")}</span></p>
      )}
    </>
  );
}
