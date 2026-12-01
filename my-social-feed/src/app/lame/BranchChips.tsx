"use client";
import React from "react";

export type Branch = { topic: string; via: string; posts: number };

type Props = {
  branches: Branch[];
  onFollow: (topic: string) => void;
};

/** The reader's content branches (backend app/posts/branches.py): topics next to
    the ones they follow. Following one makes it a root, so new branches grow from it. */
export default function BranchChips({ branches, onFollow }: Readonly<Props>) {
  if (branches.length === 0) {
    return (
      <p style={{ color: "#666", fontSize: 13 }} data-testid="branches-empty">
        No branches yet. Follow a few topics in Bubbles, or react to some posts, and topics next to them show up here.
      </p>
    );
  }
  return (
    <ul style={{ listStyle: "none", padding: 0, display: "flex", flexWrap: "wrap", gap: 8 }}>
      {branches.map((branch) => (
        <li
          key={branch.topic}
          style={{ border: "1px solid #ccc", borderRadius: 16, padding: "4px 10px", fontSize: 13 }}
        >
          <strong>#{branch.topic}</strong>
          <span style={{ color: "#666" }}> via #{branch.via} · {branch.posts} posts </span>
          <button onClick={() => onFollow(branch.topic)} aria-label={`Follow #${branch.topic}`}>
            Follow
          </button>
        </li>
      ))}
    </ul>
  );
}
