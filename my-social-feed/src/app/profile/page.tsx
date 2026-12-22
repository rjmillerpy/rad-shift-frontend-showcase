"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import api from "@/lib/api";
import PostCard from "@/components/PostCard";
import FloatingButtons from "@/components/FloatingButtons";
import { useAuth } from "@/hooks/useAuth";
import { usePostInteractions } from "@/hooks/usePostInteractions";
import { useReplies } from "@/hooks/useReplies";
import type { Post } from "@/types/post";
import type { Profile } from "@/types/profile";
import ProfileHeader from "./ProfileHeader";
import DraftList from "./DraftList";
import SavedPosts from "./SavedPosts";
import usePostChanges from "@/components/social/usePostChanges";
import SocialButton from "@/components/social/SocialButton";
import { IconCap } from "@/components/softtouch/IconCap";

const TABS = ["posts", "saved", "drafts"] as const;
type ProfileTab = (typeof TABS)[number];

const TAB_PATHS: Record<ProfileTab, string> = {
  posts: "M4 5h16v14H4z M8 9h8 M8 13h6 M8 16h4",
  saved: "M6 4h12v16l-6-4-6 4z",
  drafts: "M14 5l5 5 M4 20l5-1L21 7l-5-5L4 14z M4 20h16",
};

export default function ProfilePage() {
  const { token } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [bio, setBio] = useState("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [activeTab, setActiveTab] = useState<ProfileTab>("posts");
  const [savedPosts, setSavedPosts] = useState<Post[]>([]);
  const [drafts, setDrafts] = useState<Post[]>([]);
  const [savedRevision, setSavedRevision] = useState(0);
  const { controls: changes, status: changeStatus } = usePostChanges();

  const fetchProfile = useCallback(async () => {
    try {
      const res = await api.get("/profile/me");
      const sortedPosts = [...(res.data.posts || [])].sort(
        (a: Post, b: Post) => b.unix_timestamp - a.unix_timestamp,
      );
      setProfile({ ...res.data, posts: sortedPosts });
      setBio(res.data.bio || "");
    } catch (error) {
      console.error("Error fetching profile:", error);
    }
  }, []);

  const fetchSaved = useCallback(async () => {
    try {
      const res = await api.get("/posts/saved");
      setSavedPosts(
        [...(res.data.posts || [])].sort(
          (a: Post, b: Post) => b.unix_timestamp - a.unix_timestamp,
        ),
      );
    } catch (error) {
      console.error("Error fetching saved posts:", error);
    }
  }, []);

  const fetchDrafts = useCallback(async () => {
    try {
      const res = await api.get("/posts/drafts");
      setDrafts(
        [...(res.data.drafts || [])].sort(
          (a: Post, b: Post) => b.unix_timestamp - a.unix_timestamp,
        ),
      );
    } catch (error) {
      console.error("Error fetching drafts:", error);
    }
  }, []);

  useEffect(() => {
    if (token) {
      void fetchProfile();
      void fetchSaved();
      void fetchDrafts();
    }
  }, [token, fetchProfile, fetchSaved, fetchDrafts]);

  const publishDraft = async (postId: number) => {
    if (!token) return;

    try {
      await api.post(`/posts/drafts/publish/${postId}`, {});
      setDrafts((previous) => previous.filter((draft) => draft.id !== postId));
      void fetchProfile();
      void fetchDrafts();
    } catch (error) {
      console.error("Error publishing draft:", error);
    }
  };

  const handleBioUpdate = async () => {
    if (!token) return;

    try {
      await api.put("/profile/me", { bio });
      void fetchProfile();
    } catch (error) {
      console.error("Error updating bio:", error);
    }
  };

  const handleImageUpload = async () => {
    if (!token || !selectedFile) return;

    const formData = new FormData();
    formData.append("file", selectedFile);

    try {
      await api.post("/profile/me/upload-profile-pic", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      void fetchProfile();
    } catch (error) {
      console.error("Image upload failed:", error);
    }
  };

  const setPosts = useCallback((fn: (previous: Post[]) => Post[]) => {
    setProfile((previous) =>
      previous ? { ...previous, posts: fn(previous.posts) } : previous,
    );
    setSavedPosts(fn);
  }, []);

  const actions = usePostInteractions(setPosts);
  const { replyProps } = useReplies();

  if (!token) {
    return (
      <div style={{ padding: 20, maxWidth: 600, margin: "auto" }}>
        <p>please <a href="/login">log in</a> to view your profile.</p>
      </div>
    );
  }

  function keepSaved(post: Post) {
    setSavedPosts((previous) =>
      previous.some((item) => item.id === post.id)
        ? previous.map((item) =>
            item.id === post.id ? { ...item, saved_by_me: true } : item,
          )
        : [post, ...previous],
    );
  }

  const renderPost = (post: Post, index: number) => (
    <PostCard
      key={post.id}
      post={post}
      index={index}
      {...actions}
      {...replyProps}
      changes={changes}
      onReactionChange={(result) => {
        setPosts((previous) =>
          previous.map((item) =>
            item.id === post.id
              ? {
                  ...item,
                  reactions: result.reactions,
                  my_reaction: result.mine,
                }
              : item,
          ),
        );
      }}
      onSaveForLater={() => {
        keepSaved({ ...post, saved_by_me: true });

        setProfile((previous) =>
          previous
            ? {
                ...previous,
                posts: previous.posts.map((item) =>
                  item.id === post.id ? { ...item, saved_by_me: true } : item,
                ),
              }
            : previous,
        );

        setSavedRevision((value) => value + 1);
      }}
      onToggleSave={async (postId) => {
        const saved = await actions.onToggleSave(postId);

        if (saved) {
          keepSaved({ ...post, saved_by_me: true });
        } else if (post.saved_by_me) {
          // The existing toggle returns false for both errors and unsaves.
          // Reconcile against the server before removing the card.
          await fetchSaved();
        }

        setSavedRevision((value) => value + 1);
        return saved;
      }}
    />
  );

  const renderPostList = (posts: Post[], emptyMessage: string) => {
    const visible = changes.list(posts);

    return visible.length > 0 ? (
      <div className="rs-feed-list">
        {visible.map((post, index) => renderPost(post, index))}
      </div>
    ) : (
      <p>{emptyMessage}</p>
    );
  };

  return (
    <div style={{ padding: 20, maxWidth: 600, margin: "auto" }}>
      <FloatingButtons />

      <h2>Your Profile</h2>

      <p style={{ margin: "0 0 12px" }}>
        <Link href="/profile/customize">Customize your profile</Link>
        {": colours, font, banner and Top Friends."}
      </p>

      <ProfileHeader
        profile={profile}
        bio={bio}
        onBioChange={setBio}
        onBioUpdate={handleBioUpdate}
        onFileSelect={setSelectedFile}
        onImageUpload={handleImageUpload}
      />

      <div className="rs-tabs rs-profile-tabs">
        {TABS.map((tab) => (
          <SocialButton
            key={tab}
            className="rs-tab"
            pressed={activeTab === tab}
            onClick={() => setActiveTab(tab)}
          >
            <IconCap accent={activeTab === tab}>
              <svg
                className="i"
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.8}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d={TAB_PATHS[tab]} />
              </svg>
            </IconCap>
            <span>{tab}</span>
          </SocialButton>
        ))}
      </div>

      {changeStatus}

      {activeTab === "posts" && (
        <>
          <h3>Your Posts</h3>
          {renderPostList(profile?.posts ?? [], "No posts yet.")}
        </>
      )}

      {activeTab === "saved" && (
        <SavedPosts
          posts={savedPosts}
          renderPost={renderPost}
          visiblePosts={(posts) => changes.list(posts)}
          onKeepSaved={keepSaved}
          refreshKey={savedRevision}
        />
      )}

      {activeTab === "drafts" && (
        <>
          <h3>Drafts</h3>
          <DraftList
            drafts={drafts}
            token={token}
            changes={changes}
            onPublish={publishDraft}
          />
        </>
      )}
    </div>
  );
}
