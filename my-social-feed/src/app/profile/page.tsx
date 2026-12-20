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
  const { controls: changes, status: changeStatus } = usePostChanges();

  const fetchProfile = useCallback(async () => {
    try {
      const res = await api.get("/profile/me");
      const sortedPosts = [...(res.data.posts || [])].sort(
        (a: Post, b: Post) => b.unix_timestamp - a.unix_timestamp
      );
      setProfile({ ...res.data, posts: sortedPosts });
      setBio(res.data.bio || "");
    } catch (e) {
      console.error("Error fetching profile:", e);
    }
  }, []);

  const fetchSaved = useCallback(async () => {
    try {
      const res = await api.get("/posts/saved");
      setSavedPosts((res.data.posts || []).sort(
        (a: Post, b: Post) => b.unix_timestamp - a.unix_timestamp
      ));
    } catch (e) {
      console.error("Error fetching saved posts:", e);
    }
  }, []);

  const fetchDrafts = useCallback(async () => {
    try {
      const res = await api.get("/posts/drafts");
      setDrafts((res.data.drafts || []).sort(
        (a: Post, b: Post) => b.unix_timestamp - a.unix_timestamp
      ));
    } catch (e) {
      console.error("Error fetching drafts:", e);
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
    } catch (e) {
      console.error("Error publishing draft:", e);
    }
  };

  const handleBioUpdate = async () => {
    if (!token) return;
    try {
      await api.put("/profile/me", { bio });
      void fetchProfile();
    } catch (e) {
      console.error("Error updating bio:", e);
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
    } catch (e) {
      console.error("Image upload failed:", e);
    }
  };

  // ── Post interaction handlers ──────────────────────────────────────────
  // usePostActions expects a setter shaped like `(prev => next) => void`. We
  // fan it out to both `profile.posts` and `savedPosts` so a reaction on either
  // tab updates the counts everywhere the post appears.
  const setPosts = useCallback((fn: (prev: Post[]) => Post[]) => {
    setProfile((prev) => (prev ? { ...prev, posts: fn(prev.posts) } : prev));
    setSavedPosts(fn);
  }, []);

  const actions = usePostInteractions(setPosts);
  const { replyProps } = useReplies();

  if (!token) {
    return (
      <div style={{ padding: "20px", maxWidth: "600px", margin: "auto" }}>
        <p>Please <a href="/login">log in</a> to view your profile.</p>
      </div>
    );
  }

  const renderPostList = (posts: Post[], emptyMessage: string) => {
    const visible = changes.list(posts);
    return visible.length > 0 ? (
      <div className="rs-feed-list">
        {visible.map((post, index) => (
          <PostCard
            key={post.id || index}
            post={post}
            index={index}
            {...actions}
            {...replyProps}
            changes={changes}
          />
        ))}
      </div>
    ) : (
      <p>{emptyMessage}</p>
    );
  };

  return (
    <div style={{ padding: "20px", maxWidth: "600px", margin: "auto" }}>
      <FloatingButtons />
      <h2>Your Profile</h2>
      <p style={{ margin: "0 0 12px" }}>
        <Link href="/profile/customize">Customize your profile</Link>: colours, font, banner and Top Friends.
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
        <>
          <h3>Saved</h3>
          {renderPostList(savedPosts, "No saved posts yet.")}
        </>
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
