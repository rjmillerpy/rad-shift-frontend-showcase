"use client";
import React from "react";
import type { Post } from "@/types/post";
import { Panel } from "@/components/softtouch/Panel";
import EditablePostText from "@/components/social/EditablePostText";
import type { PostChanges } from "@/components/social/usePostChanges";

type Props = {
  drafts: Post[];
  token: string;
  changes: PostChanges;
  onPublish: (postId: number) => void;
};

export default function DraftList({ drafts, token, changes, onPublish }: Props) {
  const visible = changes.list(drafts);
  if (visible.length === 0) return <p>No drafts yet.</p>;

  return (
    <div className="rs-feed-list">
      {visible.map((post) => (
        <Panel as="article" id={`post-${post.id}`} key={post.id} className="rs-post rs-draft">
          <EditablePostText
            post={post}
            token={token}
            changes={changes}
            subject="draft"
            onPublish={onPublish}
          >
            <p className="rs-words keep-case">{post.text}</p>
          </EditablePostText>
          {post.image_url && (
            <img src={post.image_url} alt="Draft"
              style={{ maxWidth: "100%", borderRadius: 10, marginTop: 10 }} />
          )}
          {post.video_url && (
            <video controls style={{ maxWidth: "100%", borderRadius: 10, marginTop: 10 }}>
              <source src={post.video_url} type="video/mp4" />
            </video>
          )}
          {post.audio_url && (
            <audio controls style={{ width: "100%", marginTop: 10 }}>
              <source src={post.audio_url} />
            </audio>
          )}
          <p className="rs-small" suppressHydrationWarning>
            Saved {new Date(post.unix_timestamp * 1000).toLocaleString()}
          </p>
        </Panel>
      ))}
    </div>
  );
}
