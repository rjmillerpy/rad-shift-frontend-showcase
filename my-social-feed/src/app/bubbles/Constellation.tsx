"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import AiLabelBadge from "@/components/AiLabelBadge";
import AutomatedBadge from "@/components/AutomatedBadge";
import type { Post } from "@/types/post";
import type { OrbitItem, TopicDef, ViewportSize } from "./types";
import { DEEP_READ_HOVER_MS, VIEW_SCALE_REF_PX } from "./constants";
import { extractPostCategories, getMicroCategories } from "./orbit";
import PostHoverTooltip from "./PostHoverTooltip";
import QuickActionMenu from "./QuickActionMenu";
import { PinnedProfileBubble } from "./ProfileBubble";
import CenterBubble from "./CenterBubble";
import OrbitBubble from "./OrbitBubble";

type Props = {
  selectedPost: Post | null;
  selectedTopic: TopicDef | null;
  posts: Post[];
  subcategories: string[];
  dimensions: ViewportSize;
  token: string | null;
  profilePic: string | null;
  loadingPosts: boolean;
  visitedTopics: Set<string>;
  visitedPosts: Set<number>;
  carouselIndex: Record<number, number>;
  setCarouselIndex: React.Dispatch<React.SetStateAction<Record<number, number>>>;
  onTopicClick: (topic: TopicDef) => void;
  onPostClick: (post: Post) => void;
  onBack: () => void;
  onHome: () => void;
  onPaginate: () => void;
  onQuickAction: (action: string, post: Post) => void;
};

type Point = { x: number; y: number };

function Labels({ post }: { post: Post }) {
  return (
    <div className="bubble-labels">
      <AiLabelBadge label={post.ai_label} />
      <AutomatedBadge automated={post.automated} />
    </div>
  );
}

function relatedItems(
  selectedPost: Post | null,
  selectedTopic: TopicDef | null,
  subcategories: string[],
): OrbitItem[] {
  const major = selectedPost ? extractPostCategories(selectedPost) : [];
  const majorKeys = major.map((tag) => tag.toLowerCase());
  const related = subcategories
    .filter((tag) => !majorKeys.includes(tag.toLowerCase()))
    .slice(0, 3);

  const categories: OrbitItem[] = [...major, ...related].map((tag) => ({
    type: "subcategory",
    label: tag.charAt(0).toUpperCase() + tag.slice(1),
    tag,
  }));

  const micros: OrbitItem[] = getMicroCategories(
    major[0] || selectedTopic?.label || "",
    3,
  )
    .filter((tag) => !subcategories.includes(tag.toLowerCase())
      && !majorKeys.includes(tag.toLowerCase()))
    .map((tag) => ({ type: "micro", label: tag, tag }));

  return [...categories, ...micros];
}

export default function Constellation({
  selectedPost, selectedTopic, posts, subcategories, dimensions, token,
  profilePic, loadingPosts, visitedTopics, visitedPosts,
  carouselIndex, setCarouselIndex, onTopicClick, onPostClick,
  onBack, onHome, onPaginate, onQuickAction,
}: Props) {
  const router = useRouter();
  const [hoveredPost, setHoveredPost] = useState<Post | null>(null);
  const [hoverPos, setHoverPos] = useState<Point>({ x: 0, y: 0 });
  const hoverStart = useRef(0);
  const [deepReadPosts, setDeepReadPosts] = useState<Set<number>>(new Set());
  const [quickPost, setQuickPost] = useState<Post | null>(null);
  const [quickPos, setQuickPos] = useState<Point>({ x: 0, y: 0 });
  const [pageStart, setPageStart] = useState(0);

  const field = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState<{ origin: Point; ends: Point[] } | null>(null);

  const color = selectedTopic?.color || "#007bff";
  const viewScale = Math.max(
    0.5,
    Math.min(1.5, Math.min(dimensions.w, dimensions.h) / VIEW_SCALE_REF_PX),
  );
  const categories = relatedItems(selectedPost, selectedTopic, subcategories);
  const target = Math.max(8, Math.min(24, Math.round(
    dimensions.w * dimensions.h / 40000,
  )));
  const capacity = Math.max(3, target - 3 - categories.length);
  const available = posts.filter((post) => post.id !== selectedPost?.id);
  const start = pageStart < available.length
    ? pageStart
    : Math.max(0, Math.floor((available.length - 1) / capacity) * capacity);
  const visible = available.slice(start, start + capacity);

  const items: OrbitItem[] = [
    { type: "back", label: "Back" },
    { type: "balloon", label: "🎈" },
    { type: "paginate", label: "More" },
    ...categories,
    ...visible.map((post): OrbitItem => ({
      type: "post",
      label: post.text,
      post,
    })),
  ];

  const identity = `${selectedTopic?.label ?? ""}-${selectedPost?.id ?? ""}`;

  useEffect(() => {
    setPageStart(0);
    setHoveredPost(null);
    setQuickPost(null);
  }, [identity]);

  useEffect(() => {
    const container = field.current;
    if (!container) return;

    const measure = () => {
      const bounds = container.getBoundingClientRect();
      const center = container.querySelector<HTMLElement>(".bubble-center-art");
      if (!center) return;

      const point = (element: HTMLElement): Point => {
        const rect = element.getBoundingClientRect();
        return {
          x: rect.left - bounds.left + rect.width / 2,
          y: rect.top - bounds.top + rect.height / 2,
        };
      };

      setLines({
        origin: point(center),
        ends: Array.from(
          container.querySelectorAll<HTMLElement>(".bubble-orbit-art"),
          point,
        ),
      });
    };

    measure();

    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }

    const observer = new ResizeObserver(measure);
    observer.observe(container);
    container.querySelectorAll(".bubble-orbit-cell, .bubble-center")
      .forEach((element) => observer.observe(element));

    return () => observer.disconnect();
  }, [identity, items.length, dimensions.w, dimensions.h, start]);

  function openMenu(post: Post, x: number, y: number) {
    setHoveredPost(null);
    setQuickPost(post);
    setQuickPos({
      x: Math.max(8, Math.min(x, window.innerWidth - 202)),
      y: Math.max(8, Math.min(y, window.innerHeight - 470)),
    });
  }

  function paginate() {
    if (start + capacity < available.length) {
      setPageStart(start + capacity);
    } else if (!loadingPosts) {
      setPageStart(available.length);
      onPaginate();
    }
  }

  const centerLabel = selectedPost
    ? selectedPost.text.length > 100
      ? `${selectedPost.text.slice(0, 100)}…`
      : selectedPost.text
    : selectedTopic?.label || "";

  return (
    <div className="bubble-constellation">
      {hoveredPost && !quickPost && (
        <PostHoverTooltip
          post={hoveredPost}
          x={hoverPos.x}
          y={hoverPos.y}
          viewport={dimensions}
        />
      )}

      <div className="bubble-orbit-field" ref={field}>
        {lines && (
          <svg className="bubble-connections" aria-hidden="true">
            {lines.ends.map((end, index) => (
              <g key={index}>
                <line
                  x1={lines.origin.x}
                  y1={lines.origin.y}
                  x2={end.x}
                  y2={end.y}
                  stroke={color}
                  strokeWidth={1.5}
                  opacity={0.22}
                />
                <line
                  x1={lines.origin.x}
                  y1={lines.origin.y}
                  x2={end.x}
                  y2={end.y}
                  stroke={color}
                  strokeWidth={2}
                  strokeDasharray="6 8"
                  opacity={0.45}
                  className="bubble-dashes"
                />
              </g>
            ))}
          </svg>
        )}

        <div className="bubble-center">
          {selectedPost && <Labels post={selectedPost} />}
          <div className="bubble-center-art">
            <CenterBubble
              key={selectedPost?.id ?? selectedTopic?.label}
              selectedPost={selectedPost}
              selectedTopic={selectedTopic}
              cx={0}
              cy={0}
              viewScale={Math.min(viewScale, 1)}
              centerSize={selectedPost ? 190 : 154}
              centerColor={color}
              centerLabel={centerLabel}
              carouselIndex={carouselIndex}
              onCarouselChange={(postId, next) => setCarouselIndex(
                (prev) => ({ ...prev, [postId]: next }),
              )}
              onOpenPost={(id) => router.push(`/post/${id}`)}
              onContextMenu={openMenu}
            />
          </div>

          {selectedPost && (
            <button
              type="button"
              className="bubble-more"
              aria-label={`More actions for @${selectedPost.username}`}
              onClick={(event) => {
                const rect = event.currentTarget.getBoundingClientRect();
                openMenu(selectedPost, rect.left, rect.bottom);
              }}
            >
              More actions
            </button>
          )}
        </div>

        {items.map((item, index) => {
          const isPost = item.type === "post";
          const isTopic = item.type === "subcategory" || item.type === "micro";
          const media = isPost && !!(
            item.post.image_url || item.post.audio_url || item.post.video_url
          );
          const size = isPost
            ? Math.round(
              Math.min(media ? 144 : 132, 100 + item.label.length * 0.25)
              * Math.max(0.9, Math.min(viewScale, 1)),
            )
            : isTopic ? 106 : 84;

          return (
            <div
              key={isPost ? `post-${item.post.id}` : `${item.type}-${item.label}-${index}`}
              className="bubble-orbit-cell"
              data-kind={item.type}
            >
              {isPost && <Labels post={item.post} />}

              <div className="bubble-orbit-art">
                <OrbitBubble
                  item={item}
                  position={{ x: 0, y: 0 }}
                  size={size}
                  viewScale={Math.min(viewScale, 1)}
                  centerColor={color}
                  carouselIndex={carouselIndex}
                  isVisitedTopic={isTopic && visitedTopics.has(item.tag.toLowerCase())}
                  isVisitedPost={isPost && visitedPosts.has(item.post.id)}
                  isDeepRead={isPost && deepReadPosts.has(item.post.id)}
                  onBack={onBack}
                  onHome={onHome}
                  onPaginate={paginate}
                  onTopicClick={(label, tagColor) => onTopicClick({
                    label,
                    color: tagColor,
                    isFeed: false,
                  })}
                  onPostClick={onPostClick}
                  onContextMenuPost={openMenu}
                  onHoverEnter={(post, x, y) => {
                    setHoveredPost(post);
                    hoverStart.current = Date.now();
                    setHoverPos({ x, y });
                  }}
                  onHoverMove={(x, y) => setHoverPos({ x, y })}
                  onHoverLeave={() => {
                    if (hoveredPost && Date.now() - hoverStart.current > DEEP_READ_HOVER_MS) {
                      setDeepReadPosts((prev) => new Set(prev).add(hoveredPost.id));
                    }
                    setHoveredPost(null);
                  }}
                />
              </div>

              {isPost && (
                <button
                  type="button"
                  className="bubble-more"
                  aria-label={`More actions for @${item.post.username}`}
                  onClick={(event) => {
                    const rect = event.currentTarget.getBoundingClientRect();
                    openMenu(item.post, rect.left, rect.bottom);
                  }}
                >
                  More actions
                </button>
              )}

              {!isPost && !isTopic && (
                <span className="bubble-control-caption" aria-hidden="true">
                  {item.type === "balloon" ? "Overview" : item.label}
                </span>
              )}
            </div>
          );
        })}
      </div>

      <div className="bubble-orbit-footer">
        {token && (
          <div className="bubble-pinned-profile">
            <PinnedProfileBubble profilePic={profilePic} />
          </div>
        )}
        {start > 0 && (
          <button
            type="button"
            className="bubble-more"
            onClick={() => setPageStart(Math.max(0, start - capacity))}
          >
            Previous posts
          </button>
        )}
        <span role="status">
          {loadingPosts
            ? "Loading posts..."
            : available.length === 0
              ? "No related posts yet."
              : ""}
        </span>
      </div>

      {quickPost && (
        <QuickActionMenu
          post={quickPost}
          x={quickPos.x}
          y={quickPos.y}
          onAction={(action, post) => {
            onQuickAction(action, post);
            setQuickPost(null);
          }}
          onClose={() => setQuickPost(null)}
        />
      )}
    </div>
  );
}
