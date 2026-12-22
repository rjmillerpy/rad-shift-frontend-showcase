"use client";

import {
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
  type ReactNode,
} from "react";

type Props = {
  title: string;
  children: ReactNode;
  onClose: () => void;
  locked?: boolean;
  wide?: boolean;
  className?: string;
  testId?: string;
  customHeader?: boolean;
  onShortcut?: (event: KeyboardEvent<HTMLDialogElement>) => void;
};

const FOCUSABLE = [
  "button:not(:disabled)",
  "input:not(:disabled):not([type='hidden'])",
  "select:not(:disabled)",
  "textarea:not(:disabled)",
  "a[href]",
  "iframe",
  "audio[controls]",
  "video[controls]",
  "[contenteditable='true']",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

function candidates(dialog: HTMLDialogElement): HTMLElement[] {
  return Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE))
    .filter((element) => {
      if (element.closest("[hidden],[inert],[aria-hidden='true']")) return false;
      if (element.matches(":disabled")) return false;

      const style = window.getComputedStyle(element);

      return style.display !== "none" && style.visibility !== "hidden";
    });
}

export default function Panel({
  title,
  children,
  onClose,
  locked = false,
  wide = false,
  className = "",
  testId,
  customHeader = false,
  onShortcut,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;

    const previous = document.activeElement;
    const inerted: HTMLElement[] = [];

    if (typeof dialog.showModal === "function") {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute("open", "");

      let node: HTMLElement = dialog;

      while (node.parentElement) {
        for (const sibling of Array.from(node.parentElement.children)) {
          if (
            sibling instanceof HTMLElement &&
            sibling !== node &&
            !sibling.hasAttribute("inert")
          ) {
            sibling.setAttribute("inert", "");
            inerted.push(sibling);
          }
        }

        node = node.parentElement;
        if (node === document.body) break;
      }
    }

    const first = dialog.querySelector<HTMLElement>("[data-initial-focus]");
    (first ?? dialog).focus({ preventScroll: true });

    const retainFocus = (event: FocusEvent) => {
      if (!dialog.open || !(event.target instanceof Node)) return;
      if (dialog.contains(event.target)) return;

      const dialogs = Array.from(
        document.querySelectorAll<HTMLDialogElement>("dialog[open]"),
      );

      if (dialogs[dialogs.length - 1] !== dialog) return;
      dialog.focus({ preventScroll: true });
    };

    document.addEventListener("focusin", retainFocus);

    return () => {
      document.removeEventListener("focusin", retainFocus);

      if (dialog.open && typeof dialog.close === "function") {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
      }

      for (const element of inerted) element.removeAttribute("inert");

      if (
        previous instanceof HTMLElement &&
        previous.isConnected &&
        previous !== document.body
      ) {
        previous.focus({ preventScroll: true });
      } else {
        document.querySelector<HTMLCanvasElement>(
          '[data-testid="amble-canvas-host"] canvas',
        )?.focus({ preventScroll: true });
      }
    };
  }, []);

  function handleKey(event: KeyboardEvent<HTMLDialogElement>) {
    event.stopPropagation();

    if (event.defaultPrevented || event.nativeEvent.isComposing) return;

    if (event.key === "Escape") {
      event.preventDefault();
      if (!locked && !event.repeat) onClose();
      return;
    }

    if (event.key !== "Tab") {
      onShortcut?.(event);
      return;
    }

    const dialog = event.currentTarget;
    const elements = candidates(dialog);

    if (!elements.length) {
      event.preventDefault();
      dialog.focus();
      return;
    }

    const first = elements[0];
    const last = elements[elements.length - 1];
    const active = document.activeElement;

    if (event.shiftKey && (active === first || active === dialog)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  }

  return (
    <dialog
      ref={ref}
      className={[
        "amble-panel",
        wide ? "amble-panel-wide" : "",
        className,
      ].filter(Boolean).join(" ")}
      aria-label={title}
      aria-modal="true"
      tabIndex={-1}
      data-testid={testId}
      onCancel={(event) => {
        event.preventDefault();
        if (!locked) onClose();
      }}
      onKeyDown={handleKey}
      onKeyUp={(event) => event.stopPropagation()}
    >
      {!customHeader && (
        <div className="amble-panel-bar">
          <span>RadShift / Amble</span>
          <button
            type="button"
            disabled={locked}
            aria-label={`Close ${title}`}
            onClick={onClose}
          >
            Close ×
          </button>
        </div>
      )}

      {children}
    </dialog>
  );
}
