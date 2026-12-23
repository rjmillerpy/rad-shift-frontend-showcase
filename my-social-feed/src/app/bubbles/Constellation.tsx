"use client";
import { clipText } from "@/lib/clipText";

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
import FloatingPost from "./FloatingPost";
import { useFloatingPosts } from "./useFloatingPosts";
import "./floating-posts.css";

const POP_MS = 220;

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
    label: tag,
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

// Remount local simulation and dismissal state when entering another topic
// or selecting another centre post. Pending pop timers are cleaned up too.
export default function Constellation(props: Props) {
  const identity = JSON.stringify([
    props.selectedTopic?.label,
    props.selectedTopic?.tab,
    props.selectedPost?.id,
  ]);

  return <ConstellationView key={identity} {...props} identity={identity} />;
}

function ConstellationView({
  selectedPost, selectedTopic, posts, subcategories, dimensions, token,
  profilePic, loadingPosts, visitedTopics, visitedPosts,
  carouselIndex, setCarouselIndex, onTopicClick, onPostClick,
  onBack, onHome, onPaginate, onQuickAction, identity,
}: Props & { identity: string }) {
  const router = useRouter();
  const [hoveredPost, setHoveredPost] = useState<Post | null>(null);
  const [hoverPos, setHoverPos] = useState<Point>({ x: 0, y: 0 });
  const hoverStart = useRef(0);
  const [deepReadPosts, setDeepReadPosts] = useState<Set<number>>(new Set());
  const [quickPost, setQuickPost] = useState<Post | null>(null);
  const [quickPos, setQuickPos] = useState<Point>({ x: 0, y: 0 });
  const [pageStart, setPageStart] = useState(0);
  const [dismissed, setDismissed] = useState<Set<number>>(new Set());
  const [popping, setPopping] = useState<Set<number>>(new Set());
  const [announcement, setAnnouncement] = useState("");

  const timers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const refillPending = useRef(false);
  const requestedAt = useRef<number | null>(null);
  const restoreFocus = useRef(false);

  const field = useRef<HTMLDivElement>(null);
  const postField = useRef<HTMLDivElement>(null);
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

  const seen = new Set<number>();
  const available = posts.filter((post) => {
    if (
      post.id === selectedPost?.id ||
      dismissed.has(post.id) ||
      seen.has(post.id)
    ) return false;

    seen.add(post.id);
    return true;
  });

  const start = Math.min(pageStart, available.length);
  const visible = available.slice(start, start + capacity);

  const controls: OrbitItem[] = [
    { type: "back", label: "Back" },
    { type: "balloon", label: "🎈" },
    { type: "paginate", label: "More" },
    ...categories,
  ];

  const { register, hold, reduced } = useFloatingPosts({
    field: postField,
    ids: visible.map((post) => post.id),
    identity,
    fallbackWidth: Math.max(176, dimensions.w - 24),
    viewportHeight: dimensions.h,
  });

  useEffect(() => {
    const activeTimers = timers.current;
    return () => {
      activeTimers.forEach((timer) => clearTimeout(timer));
      activeTimers.clear();
    };
  }, []);

  useEffect(() => {
    if (requestedAt.current !== null && posts.length !== requestedAt.current) {
      requestedAt.current = null;
    }

    if (!refillPending.current || loadingPosts) return;

    refillPending.current = false;

    if (
      available.length - start < capacity &&
      requestedAt.current !== posts.length
    ) {
      requestedAt.current = posts.length;
      onPaginate();
    }
  }, [dismissed, available.length, capacity, loadingPosts, onPaginate, posts.length, start]);

  useEffect(() => {
    if (!restoreFocus.current) return;
    restoreFocus.current = false;

    const next = postField.current?.querySelector<HTMLButtonElement>(
      '.floating-post[data-popping="false"] .bubble-orbit-art button',
    );
    const more = field.current?.querySelector<HTMLButtonElement>(
      '[data-kind="paginate"] button',
    );

    (next || more)?.focus({ preventScroll: true });
  }, [dismissed]);

  useEffect(() => {
    const container = field.current;
    if (!container) return;

    function measure() {
      if (!container) return;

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
    }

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
  }, [controls.length, dimensions.w, dimensions.h]);

  function openMenu(post: Post, x: number, y: number) {
    if (timers.current.has(post.id)) return;

    setHoveredPost(null);
    setQuickPost(post);
    setQuickPos({
      x: Math.max(8, Math.min(x, window.innerWidth - 202)),
      y: Math.max(8, Math.min(y, window.innerHeight - 470)),
    });
  }

  function paginate() {
    if (loadingPosts) return;

    setHoveredPost(null);
    setQuickPost(null);

    if (start + capacity < available.length) {
      setPageStart(start + capacity);
    } else {
      requestedAt.current = posts.length;
      onPaginate();

      // A full page can advance immediately. A partial page stays visible
      // while the existing hook appends its next batch.
      if (visible.length === capacity) {
        setPageStart(start + capacity);
      }
    }
  }

  function pop(id: number) {
    if (timers.current.has(id) || dismissed.has(id)) return;

    const node = postField.current?.querySelector<HTMLElement>(
      `[data-post-id="${id}"]`,
    );

    const hadFocus = !!node?.contains(document.activeElement);

    setHoveredPost((current) => current?.id === id ? null : current);
    setQuickPost((current) => current?.id === id ? null : current);
    setPopping((current) => new Set(current).add(id));
    hold(id, true);

    const timer = setTimeout(() => {
      timers.current.delete(id);

      if (
        hadFocus &&
        (node?.contains(document.activeElement) ||
          document.activeElement === document.body)
      ) {
        restoreFocus.current = true;
      }

      refillPending.current = true;
      setDismissed((current) => new Set(current).add(id));
      setPopping((current) => {
        const next = new Set(current);
        next.delete(id);
        return next;
      });

      setAnnouncement("bubble popped");
      hold(id, false);
    }, POP_MS);

    timers.current.set(id, timer);
  }

  function bubbleProps(
    item: OrbitItem,
    size: number,
  ): React.ComponentProps<typeof OrbitBubble> {
    const isPost = item.type === "post";
    const isTopic = item.type === "subcategory" || item.type === "micro";

    return {
      item,
      position: { x: 0, y: 0 },
      size,
      viewScale: Math.min(viewScale, 1),
      centerColor: color,
      carouselIndex,
      isVisitedTopic: isTopic && visitedTopics.has(item.tag.toLowerCase()),
      isVisitedPost: isPost && visitedPosts.has(item.post.id),
      isDeepRead: isPost && deepReadPosts.has(item.post.id),
      onBack,
      onHome,
      onPaginate: paginate,
      onTopicClick: (label, tagColor) => onTopicClick({
        label,
        color: tagColor,
        isFeed: false,
      }),
      onPostClick,
      onContextMenuPost: openMenu,
      onHoverEnter: (post, x, y) => {
        if (timers.current.has(post.id)) return;
        setHoveredPost(post);
        hoverStart.current = Date.now();
        setHoverPos({ x, y });
      },
      onHoverMove: (x, y) => setHoverPos({ x, y }),
      onHoverLeave: () => {
        if (hoveredPost && Date.now() - hoverStart.current > DEEP_READ_HOVER_MS) {
          setDeepReadPosts((prev) => new Set(prev).add(hoveredPost.id));
        }
        setHoveredPost(null);
      },
    };
  }

  const centerLabel = selectedPost
    ? selectedPost.text.length > 100
      ? clipText(selectedPost.text, 100)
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
              aria-label={`more actions for @${selectedPost.username}`}
              onClick={(event) => {
                const rect = event.currentTarget.getBoundingClientRect();
                openMenu(selectedPost, rect.left, rect.bottom);
              }}
            >
              more actions
            </button>
          )}
        </div>

        {controls.map((item, index) => {
          const isTopic = item.type === "subcategory" || item.type === "micro";

          return (
            <div
              key={`${item.type}-${item.label}-${index}`}
              className="bubble-orbit-cell"
              data-kind={item.type}
            >
              <div className="bubble-orbit-art">
                <OrbitBubble {...bubbleProps(item, isTopic ? 106 : 84)} />
              </div>

              {!isTopic && (
                <span className="bubble-control-caption" aria-hidden="true">
                  {item.type === "balloon" ? "overview" : item.label.toLowerCase()}
                </span>
              )}
            </div>
          );
        })}
      </div>

      <div
        ref={postField}
        className="floating-post-field"
        role="group"
        aria-label="post bubbles"
        data-reduced={reduced}
      >
        {visible.map((post) => {
          const media = !!(post.image_url || post.audio_url || post.video_url);
          const size = Math.round(
            Math.min(media ? 144 : 132, 100 + post.text.length * 0.25)
              * Math.max(0.9, Math.min(viewScale, 1)),
          );

          const item: OrbitItem = {
            type: "post",
            label: post.text,
            post,
          };

          return (
            <FloatingPost
              key={post.id}
              post={post}
              popping={popping.has(post.id)}
              reduced={reduced}
              register={register}
              hold={hold}
              onPop={pop}
              onMore={openMenu}
              labels={<Labels post={post} />}
              bubbleProps={bubbleProps(item, size)}
            />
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
            previous posts
          </button>
        )}

        <span role="status" className="bubble-feed-status">
          {loadingPosts
            ? "Loading posts..."
            : visible.length === 0
              ? "no related posts yet."
              : ""}
        </span>

        <span className="bubble-sr-only" aria-live="polite" aria-atomic="true">
          {announcement}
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
