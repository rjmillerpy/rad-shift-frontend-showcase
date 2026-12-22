"use client";

import React, { useEffect, useRef } from "react";
import type { Post } from "@/types/post";
import OrbitBubble from "./OrbitBubble";
import { classifyMedia } from "./orbitBubbleContent";

const LONG_PRESS_MS = 600;
const MOVE_TOLERANCE = 10;

type Props = {
  post: Post;
  popping: boolean;
  reduced: boolean;
  register: (id: number, node: HTMLDivElement | null) => void;
  hold: (id: number, value: boolean) => void;
  onPop: (id: number) => void;
  onMore: (post: Post, x: number, y: number) => void;
  labels: React.ReactNode;
  bubbleProps: React.ComponentProps<typeof OrbitBubble>;
};

type Press = {
  pointerId: number;
  x: number;
  y: number;
  timer: ReturnType<typeof setTimeout>;
};

export default function FloatingPost({
  post, popping, reduced, register, hold, onPop, onMore, labels, bubbleProps,
}: Props) {
  const artRef = useRef<HTMLDivElement>(null);
  const press = useRef<Press | null>(null);
  const suppressClick = useRef(false);
  const hovered = useRef(false);
  const focused = useRef(false);
  const latestHold = useRef(hold);

  latestHold.current = hold;

  // Use the same classification as OrbitBubble, including its treatment
  // of placeholder avatar URLs.
  const mediaType = classifyMedia(post);
  const media = mediaType !== "text" && mediaType !== null;

  function updateHold() {
    hold(
      post.id,
      popping || hovered.current || focused.current || !!press.current,
    );
  }

  function cancelPress() {
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
    updateHold();
  }

  useEffect(() => {
    const id = post.id;
    const art = artRef.current;

    function cancel() {
      if (press.current) clearTimeout(press.current.timer);
      press.current = null;
      latestHold.current(id, hovered.current || focused.current);
    }

    function pointerLeft(event: PointerEvent) {
      if (!press.current || press.current.pointerId !== event.pointerId) {
        return;
      }

      if (
        event.relatedTarget instanceof Node &&
        art?.contains(event.relatedTarget)
      ) return;

      cancel();
    }

    function visibilityChanged() {
      if (document.hidden) cancel();
    }

    art?.addEventListener("pointerleave", pointerLeft, true);
    window.addEventListener("blur", cancel);
    document.addEventListener("visibilitychange", visibilityChanged);

    return () => {
      if (press.current) clearTimeout(press.current.timer);
      press.current = null;
      latestHold.current(id, false);
      art?.removeEventListener("pointerleave", pointerLeft, true);
      window.removeEventListener("blur", cancel);
      document.removeEventListener("visibilitychange", visibilityChanged);
    };
  }, [post.id]);

  function pop() {
    if (popping) return;

    cancelPress();
    hold(post.id, true);
    onPop(post.id);
  }

  function startPress(event: React.PointerEvent<HTMLDivElement>) {
    if (
      popping ||
      event.button !== 0 ||
      event.isPrimary === false ||
      press.current
    ) return;

    suppressClick.current = false;
    const pointerId = event.pointerId;

    press.current = {
      pointerId,
      x: event.clientX,
      y: event.clientY,
      timer: setTimeout(() => {
        if (press.current?.pointerId !== pointerId || document.hidden) return;
        suppressClick.current = true;
        pop();
      }, LONG_PRESS_MS),
    };

    updateHold();
  }

  return (
    <div
      ref={(node) => register(post.id, node)}
      className="bubble-orbit-cell floating-post"
      data-kind="post"
      data-post-id={post.id}
      data-popping={popping}
      data-reduced={reduced}
      data-media={media}
      data-media-type={mediaType}
      data-long={post.text.length > 55}
      onMouseEnter={() => {
        hovered.current = true;
        updateHold();
      }}
      onMouseLeave={() => {
        hovered.current = false;
        updateHold();
      }}
      onFocusCapture={() => {
        focused.current = true;
        updateHold();
      }}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          focused.current = false;
          updateHold();
        }
      }}
      onKeyDownCapture={(event) => {
        if (event.key === "Delete" && !event.repeat) {
          event.preventDefault();
          event.stopPropagation();
          pop();
        }
      }}
      onClickCapture={(event) => {
        if (popping || suppressClick.current) {
          event.preventDefault();
          event.stopPropagation();
          suppressClick.current = false;
        }
      }}
    >
      <div className="floating-post-content">
        {labels}

        <div
          ref={artRef}
          className="bubble-orbit-art"
          onPointerDown={startPress}
          onPointerMove={(event) => {
            const active = press.current;
            if (!active || active.pointerId !== event.pointerId) return;

            if (
              Math.hypot(
                event.clientX - active.x,
                event.clientY - active.y,
              ) > MOVE_TOLERANCE
            ) {
              cancelPress();
            }
          }}
          onPointerUp={cancelPress}
          onPointerCancel={cancelPress}
          onPointerLeave={cancelPress}
          onLostPointerCapture={cancelPress}
          onContextMenuCapture={(event) => {
            if (press.current || suppressClick.current || popping) {
              event.preventDefault();
              event.stopPropagation();
            }
          }}
          onDragStart={(event) => event.preventDefault()}
        >
          <OrbitBubble
            {...bubbleProps}
            onPostClick={(selected) => {
              if (!popping && !suppressClick.current) {
                bubbleProps.onPostClick(selected);
              }
            }}
          />
        </div>

        <div className="floating-post-actions">
          <button
            type="button"
            className="bubble-rim-action floating-more"
            aria-label={`more actions for @${post.username}`}
            title="More actions"
            disabled={popping}
            onClick={(event) => {
              event.stopPropagation();
              const rect = event.currentTarget.getBoundingClientRect();
              onMore(post, rect.left, rect.bottom);
            }}
          >
            <span aria-hidden="true">•••</span>
          </button>

          <button
            type="button"
            className="bubble-rim-action bubble-pop"
            aria-label={`pop post by @${post.username}`}
            title="Pop bubble"
            disabled={popping}
            onClick={(event) => {
              event.stopPropagation();
              pop();
            }}
          >
            <span aria-hidden="true">×</span>
          </button>
        </div>
      </div>
    </div>
  );
}
