"use client";

import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import Link from "next/link";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import { useAuth } from "@/hooks/useAuth";
import { usePostInteractions } from "@/hooks/usePostInteractions";
import { useReplies } from "@/hooks/useReplies";
import type { Post } from "@/types/post";
import PostCard from "@/components/PostCard";
import FloatingButtons from "@/components/FloatingButtons";
import ComposerModal from "@/components/ComposerModal";
import { Panel } from "@/components/softtouch/Panel";
import FeedState from "@/components/social/FeedState";
import SocialButton from "@/components/social/SocialButton";
import EmailVerificationBanner from "./EmailVerificationBanner";
import BranchChips from "./BranchChips";
import FeedTabs from "./FeedTabs";
import LoadMoreButton from "./LoadMoreButton";
import ProfileAvatarButton from "./ProfileAvatarButton";
import { SHARE_ANIMATION_MS } from "./constants";
import { usePlainFeed, type FeedTab } from "./usePlainFeed";
import usePostChanges from "@/components/social/usePostChanges";

const headings: Record<FeedTab, string> = {
  algo: "my algo feed",
  following: "Following",
  random: "Random",
  branches: "Branches",
};

const emptyCopy: Record<FeedTab, string> = {
  algo: "New posts will appear here. You can also try the Random feed.",
  following: "Follow people to see their posts here.",
  random: "Try another shuffle to look for posts.",
  branches: "Follow a branch to see more posts about that topic.",
};

export default function Home() {
  const router = useRouter();
  const { token, emailVerified, logout } = useAuth();
  const feed = usePlainFeed(token);
  const { posts: sourcePosts, setPosts, activeTab, status } = feed;
  const { controls: changes, status: changeStatus } = usePostChanges();
  const posts = changes.list(sourcePosts);
  const [profilePic, setProfilePic] = useState<string | null>(null);
  const [quotePreview, setQuotePreview] = useState<Post | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const { replyProps } = useReplies();

  useEffect(() => {
    if (!token) return;

    let current = true;
    async function fetchProfile() {
      try {
        const response = await api.get("/profile/me");
        if (current) setProfilePic(response.data.profile_picture_url || null);
      } catch (error: unknown) {
        if (!current) return;
        if (axios.isAxiosError(error) && error.response) {
          const statusCode = error.response.status;
          if (statusCode === 401 || statusCode === 422) {
            logout();
            setProfilePic(null);
            router.push("/login");
            return;
          }
        }
        console.error("Error fetching profile picture:", error);
      }
    }

    void fetchProfile();
    return () => { current = false; };
  }, [token, logout, router]);

  const handleQuote = useCallback((postId: number) => {
    const quoted = posts.find((post) => post.id === postId);
    if (!quoted) return;
    setQuotePreview(quoted);
    setComposerOpen(true);
  }, [posts]);

  const actions = usePostInteractions(setPosts, { onQuote: handleQuote });

  const handleShare = useCallback((postId: number) => {
    const button = document.getElementById(`share-btn-${postId}`);
    if (button) {
      button.classList.add("clicked");
      setTimeout(() => button.classList.remove("clicked"), SHARE_ANIMATION_MS);
    }
    return actions.onShare(postId);
  }, [actions]);

  function closeComposer() {
    setComposerOpen(false);
    setQuotePreview(null);
  }

  const tabs: FeedTab[] = token
    ? ["algo", "following", "random", "branches"]
    : ["algo", "random"];
  const loaded = status !== "loading" && status !== "error";
  const noBranches = activeTab === "branches" && !feed.branches.length;

  return (
    <main className="rs-page rs-stack">
      <Panel className="rs-header rs-stack">
        <div className="rs-header-main">
          <h2>Welcome to the Feed</h2>
          <div className="rs-account">
            {token ? (
              <>
                <SocialButton
                  treatment="flat"
                  className="rs-quiet"
                  onClick={() => { logout(); setProfilePic(null); }}
                >
                  Logout
                </SocialButton>
                <ProfileAvatarButton
                  profilePic={profilePic}
                  onClick={() => router.push("/profile")}
                />
              </>
            ) : (
              <>
                <Link className="rs-link" href="/signup">Signup</Link>
                <Link className="rs-link" href="/login">Login</Link>
              </>
            )}
          </div>
        </div>
        <FeedTabs tabs={tabs} activeTab={activeTab} onChange={feed.changeTab} />
      </Panel>

      {token && !emailVerified && <EmailVerificationBanner />}

      <h3 className="rs-section-title">{headings[activeTab]}</h3>
      {changeStatus}

      {activeTab === "random" && (
        <Panel className="rs-random rs-row rs-between">
          <p className="rs-grow">
            People&apos;s posts and posts from around the web, taking turns.
          </p>
          <SocialButton icon="shuffle" onClick={feed.shuffle} data-testid="shuffle-random">
            Shuffle
          </SocialButton>
        </Panel>
      )}

      {activeTab === "branches" && loaded && (
        <>
          <BranchChips branches={feed.branches} onFollow={feed.followBranch} />
          {feed.branchError && (
            <p className="rs-error" role="alert">
              Couldn&apos;t follow that topic. Please try again.
            </p>
          )}
        </>
      )}

      {status === "loading" && <FeedState state="loading" title="Loading posts..." />}

      {status === "error" && (
        <FeedState state="error" title="Couldn’t load posts." onRetry={feed.reload}>
          <p>Your feed is still here. Check your connection and try again.</p>
        </FeedState>
      )}

      {loaded && !posts.length && !noBranches && (
        <FeedState state="empty" title="No posts yet.">
          <p>{emptyCopy[activeTab]}</p>
        </FeedState>
      )}

      {loaded && (
        <div className="rs-feed-list" aria-busy={status === "more"}>
          {posts.map((post, index) => (
            <PostCard
              key={post.id}
              post={post}
              index={index}
              {...actions}
              onShare={handleShare}
              {...replyProps}
              changes={changes}
            />
          ))}
        </div>
      )}

      {status === "more-error" && (
        <p role="alert" className="rs-error">
          Couldn&apos;t load more posts. Your place is saved. Try Load more again.
        </p>
      )}

      {loaded && feed.hasMore && (
        <LoadMoreButton loading={status === "more"} onLoadMore={feed.loadMore} />
      )}

      <FloatingButtons onCompose={() => setComposerOpen(true)} />

      {composerOpen && token && (
        <ComposerModal
          token={token}
          quotePreview={quotePreview ? changes.read(quotePreview) : null}
          quotePostId={quotePreview ? changes.read(quotePreview)?.id ?? null : null}
          onClearQuote={() => setQuotePreview(null)}
          onPostCreated={() => { closeComposer(); feed.reload(); }}
          onClose={closeComposer}
        />
      )}
    </main>
  );
}
