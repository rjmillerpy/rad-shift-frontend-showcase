"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";

type Props = {
  children: ReactNode;
  label?: string;
};

/** A disclosure of ordinary buttons and links. Tab retains its native meaning. */
export default function MoreMenu({ children, label = "More" }: Props) {
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  function closeAndFocus() {
    setOpen(false);
    trigger.current?.focus({ preventScroll: true });
  }

  useLayoutEffect(() => {
    if (!open) return;
    const anchor = trigger.current;
    const menu = panel.current;
    if (!anchor || !menu) return;

    const surface = anchor.closest<HTMLElement>("[data-post-surface]");
    if (surface?.dataset.postSurface) {
      menu.dataset.postSurface = surface.dataset.postSurface;
    }

    function position() {
      if (!anchor || !menu) return;
      const rect = anchor.getBoundingClientRect();
      const viewport = window.visualViewport;
      const left = viewport?.offsetLeft ?? 0;
      const top = viewport?.offsetTop ?? 0;
      const width = viewport?.width ?? window.innerWidth;
      const height = viewport?.height ?? window.innerHeight;
      const gutter = 12;
      const gap = 6;

      menu.style.maxWidth = `${Math.max(0, width - gutter * 2)}px`;
      menu.style.maxHeight = `${Math.max(0, height - gutter * 2)}px`;
      const box = menu.getBoundingClientRect();
      const x = Math.max(left + gutter, Math.min(
        rect.right - box.width,
        left + width - box.width - gutter,
      ));
      const below = rect.bottom + gap;
      const above = rect.top - gap - box.height;
      const preferred = below + box.height <= top + height - gutter
        ? below
        : above;
      const y = Math.max(top + gutter, Math.min(
        preferred,
        top + height - box.height - gutter,
      ));
      menu.style.left = `${x}px`;
      menu.style.top = `${y}px`;
    }

    position();
    menu.querySelector<HTMLElement>("button:not(:disabled),a[href]")?.focus({
      preventScroll: true,
    });
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    window.visualViewport?.addEventListener("resize", position);
    window.visualViewport?.addEventListener("scroll", position);
    return () => {
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
      window.visualViewport?.removeEventListener("resize", position);
      window.visualViewport?.removeEventListener("scroll", position);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;

    function outside(event: Event) {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (panel.current?.contains(target) || trigger.current?.contains(target)) return;
      setOpen(false);
    }

    function escape(event: KeyboardEvent) {
      if (event.key !== "Escape" || event.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      closeAndFocus();
    }

    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside, true);
    document.addEventListener("keydown", escape, true);
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside, true);
      document.removeEventListener("keydown", escape, true);
    };
  }, [open]);

  return (
    <>
      <button
        ref={trigger}
        className="rs-more-trigger"
        type="button"
        aria-label={label}
        title={label}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((value) => !value)}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <circle cx="5" cy="12" r="1.8" />
          <circle cx="12" cy="12" r="1.8" />
          <circle cx="19" cy="12" r="1.8" />
        </svg>
      </button>
      {open && createPortal(
        <div
          ref={panel}
          id={id}
          role="group"
          aria-label="More actions"
          className="rs-more-panel"
          onKeyDown={(event) => {
            if (event.key !== "Tab") event.stopPropagation();
          }}
          onClick={(event) => {
            if (event.target instanceof Element && event.target.closest("button,a")) {
              closeAndFocus();
            }
          }}
        >
          {children}
        </div>,
        // A native modal makes anything portalled to document.body inert.
        trigger.current?.closest("dialog[open]") ?? document.body,
      )}
    </>
  );
}
