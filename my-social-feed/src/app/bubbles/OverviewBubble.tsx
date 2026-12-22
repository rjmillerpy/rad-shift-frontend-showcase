"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Bubble } from "./types";

type Props = {
  bubble: Bubble;
  dimIfZoomed: boolean;
  onClick: () => void;
  id?: number;
  popping?: boolean;
  reduced?: boolean;
  register?: (id: number, node: HTMLDivElement | null) => void;
  hold?: (id: number, value: boolean) => void;
  onPop?: () => void;
};

const LONG_PRESS_MS = 600;
const MOVE_TOLERANCE = 10;
const MIN_LABEL_PX = 11;

export default function OverviewBubble({
  bubble,
  dimIfZoomed,
  onClick,
  id = 0,
  popping = false,
  reduced = false,
  register,
  hold,
  onPop,
}: Props) {
  const hovered = useRef(false);
  const focused = useRef(false);
  const suppressClick = useRef(false);
  const labelRef = useRef<HTMLSpanElement>(null);

  const press = useRef<{
    pointerId: number;
    x: number;
    y: number;
    timer: ReturnType<typeof setTimeout>;
  } | null>(null);

  const [showActions, setShowActions] = useState(false);
  const [touch, setTouch] = useState(false);

  const style = {
    "--topic-color": bubble.color,
    "--topic-size": "100%",
  } as React.CSSProperties;

  useLayoutEffect(() => {
    const label = labelRef.current;
    const button = label?.parentElement;

    if (!label || !button) return;

    let disposed = false;

    function fitLabel() {
      if (disposed || !label || !button || !button.clientWidth) return;

      const available = Math.floor(button.clientWidth * 0.88);
      const maximum = Math.min(16, Math.max(MIN_LABEL_PX, button.clientWidth * 0.12));

      let low = MIN_LABEL_PX;
      let high = maximum;

      // Measure unwrapped text again after a resize or font change.
      delete label.dataset.wrap;
      label.style.fontSize = `${maximum}px`;

      if (label.scrollWidth <= available) return;

      label.style.fontSize = `${MIN_LABEL_PX}px`;

      if (label.scrollWidth > available) {
        label.dataset.wrap = "true";
        return;
      }

      for (let step = 0; step < 8; step++) {
        const candidate = (low + high) / 2;
        label.style.fontSize = `${candidate}px`;

        if (label.scrollWidth > available) high = candidate;
        else low = candidate;
      }

      label.style.fontSize = `${Math.floor(low * 10) / 10}px`;
    }

    fitLabel();

    const observer = typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(fitLabel)
      : null;

    observer?.observe(button);

    window.addEventListener("resize", fitLabel);

    if (document.fonts) {
      void document.fonts.ready.then(fitLabel);
    }

    return () => {
      disposed = true;
      observer?.disconnect();
      window.removeEventListener("resize", fitLabel);
    };
  }, [bubble.label, dimIfZoomed]);

  function syncHold() {
    hold?.(
      id,
      popping || hovered.current || focused.current || !!press.current,
    );

    setShowActions(hovered.current || focused.current);
  }

  function cancelPress() {
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
    syncHold();
  }

  function pop() {
    if (!onPop || dimIfZoomed || popping) return;

    cancelPress();
    hold?.(id, true);
    onPop();
  }

  useEffect(() => {
    const media = window.matchMedia?.("(any-pointer: coarse)");

    function updateTouch() {
      setTouch(
        !!media?.matches ||
        navigator.maxTouchPoints > 0,
      );
    }

    updateTouch();

    if (media?.addEventListener) {
      media.addEventListener("change", updateTouch);
    } else {
      media?.addListener?.(updateTouch);
    }

    return () => {
      if (media?.removeEventListener) {
        media.removeEventListener("change", updateTouch);
      } else {
        media?.removeListener?.(updateTouch);
      }
    };
  }, []);

  useEffect(() => {
    function cancel() {
      if (press.current) clearTimeout(press.current.timer);
      press.current = null;
      hovered.current = false;
      setShowActions(focused.current);
      hold?.(id, focused.current);
    }

    function visibilityChanged() {
      if (document.hidden) cancel();
    }

    window.addEventListener("blur", cancel);
    document.addEventListener("visibilitychange", visibilityChanged);

    return () => {
      if (press.current) clearTimeout(press.current.timer);
      press.current = null;
      hold?.(id, false);
      window.removeEventListener("blur", cancel);
      document.removeEventListener("visibilitychange", visibilityChanged);
    };
  }, [hold, id]);

  useEffect(() => {
    if (!dimIfZoomed) return;

    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
    hovered.current = false;
    focused.current = false;
    setShowActions(false);
    hold?.(id, false);
  }, [dimIfZoomed, hold, id]);

  return (
    <div
      ref={(node) => register?.(id, node)}
      className="bubble-slot floating-topic"
      style={style}
      data-topic-id={id}
      data-popping={popping}
      data-reduced={reduced}
      onMouseEnter={() => {
        hovered.current = true;
        syncHold();
      }}
      onMouseLeave={() => {
        hovered.current = false;
        syncHold();
      }}
      onFocusCapture={() => {
        focused.current = true;
        syncHold();
      }}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          focused.current = false;
          syncHold();
        }
      }}
      onKeyDownCapture={(event) => {
        if (event.key === "Delete" && !event.repeat && onPop) {
          event.preventDefault();
          event.stopPropagation();
          pop();
        }
      }}
    >
      <button
        type="button"
        className="bubble-topic"
        data-feed={bubble.isFeed}
        disabled={dimIfZoomed || popping}
        title={bubble.label}
        aria-label={bubble.label}
        onClick={(event) => {
          if (suppressClick.current || popping) {
            suppressClick.current = false;
            event.preventDefault();
            return;
          }

          onClick();
        }}
        onPointerDown={(event) => {
          if (
            !onPop ||
            popping ||
            dimIfZoomed ||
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
              if (
                press.current?.pointerId !== pointerId ||
                document.hidden
              ) return;

              suppressClick.current = true;
              pop();
            }, LONG_PRESS_MS),
          };

          syncHold();
        }}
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
        onContextMenu={(event) => {
          if (press.current || suppressClick.current) {
            event.preventDefault();
          }
        }}
        onDragStart={(event) => event.preventDefault()}
      >
        <span ref={labelRef}>{bubble.label}</span>
      </button>

      {onPop && (touch || showActions) && (
        <button
          type="button"
          className="bubble-rim-action topic-pop"
          aria-label={`pop topic ${bubble.label}`}
          title={`Pop ${bubble.label}`}
          disabled={dimIfZoomed || popping}
          onClick={(event) => {
            event.stopPropagation();
            pop();
          }}
        >
          <span aria-hidden="true">×</span>
        </button>
      )}
    </div>
  );
}
