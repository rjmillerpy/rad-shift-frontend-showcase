"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Post } from "@/types/post";

export type SavedText = {
  post_id: number;
  text: string;
  edited_at: number | null;
};

type Change =
  | { kind: "edit"; value: SavedText }
  | { kind: "delete"; parentId?: number | null };

type Changes = Record<number, Change>;

export type PostChanges = {
  read: (post: Post) => Post | null;
  list: (posts: Post[]) => Post[];
  saved: (value: SavedText) => void;
  removed: (post: Post, message: ReactNode) => void;
};

type Notice = {
  message: ReactNode;
  sequence: number;
};

export function useChangeNotice() {
  const [notice, setNotice] = useState<Notice>({ message: "", sequence: 0 });
  const statusRef = useRef<HTMLDivElement>(null);
  const destination = useRef<HTMLElement | null>(null);

  const announce = useCallback((message: ReactNode, next?: HTMLElement | null) => {
    destination.current = next ?? null;
    setNotice((previous) => ({
      message,
      sequence: previous.sequence + 1,
    }));
  }, []);

  useEffect(() => {
    if (!notice.sequence) return;
    const next = destination.current;
    if (next?.isConnected) {
      next.focus();
    } else {
      statusRef.current?.focus();
    }
    destination.current = null;
  }, [notice.sequence]);

  const status = (
    <div
      className="rs-change-status"
      role="status"
      aria-atomic="true"
      tabIndex={-1}
      ref={statusRef}
    >
      {notice.message && <span key={notice.sequence}>{notice.message}</span>}
    </div>
  );

  return { announce, status };
}

function nextReadingPosition(id: number): HTMLElement | null {
  const current = document.getElementById(`post-${id}`);
  if (!current) return null;

  const scope = current.closest(".rs-reply-unit") ?? current;
  const siblings = Array.from(scope.parentElement?.children ?? []);
  const index = siblings.indexOf(scope);

  const candidates = [
    ...siblings.slice(index + 1),
    ...siblings.slice(0, index).reverse(),
  ];

  for (const sibling of candidates) {
    if (!sibling.matches(".rs-post, .rs-reply-unit, .rs-draft")) continue;
    const target = sibling.querySelector<HTMLElement>(
      ".rs-author, .rs-owner button, .rs-reply-author strong, button, a",
    );
    if (target) {
      if (!target.matches("a, button, input, textarea, select")) {
        target.tabIndex = -1;
      }
      return target;
    }
  }

  return scope.parentElement?.closest("article")?.querySelector<HTMLElement>(
    ".rs-author, button",
  ) ?? null;
}

export default function usePostChanges() {
  const [changes, setChanges] = useState<Changes>({});
  const { announce, status } = useChangeNotice();

  const saved = useCallback((value: SavedText) => {
    setChanges((previous) => ({
      ...previous,
      [value.post_id]: { kind: "edit", value },
    }));
  }, []);

  const removed = useCallback((post: Post, message: ReactNode) => {
    const next = nextReadingPosition(post.id);
    setChanges((previous) => ({
      ...previous,
      [post.id]: { kind: "delete", parentId: post.parent_post_id },
    }));
    announce(message, next);
  }, [announce]);

  const read = useCallback((post: Post): Post | null => {
    const change = changes[post.id];
    if (change?.kind === "delete") return null;

    let result = post;
    if (change?.kind === "edit") {
      const { text, edited_at } = change.value;
      if (
        post.edited_at == null ||
        (edited_at != null && edited_at >= post.edited_at)
      ) {
        result = { ...result, text, edited_at };
      }
    }

    const quote = result.quoted_post;
    const quoteChange = quote ? changes[quote.id] : undefined;
    if (quoteChange?.kind === "delete") {
      result = { ...result, quoted_post: null, quote_unavailable: true };
    } else if (quote && quoteChange?.kind === "edit") {
      result = {
        ...result,
        quoted_post: { ...quote, text: quoteChange.value.text },
      };
    }

    return result;
  }, [changes]);

  const list = useCallback((posts: Post[]) => (
    posts.map(read).filter((post): post is Post => post !== null)
  ), [read]);

  const controls = useMemo<PostChanges>(() => ({
    read, list, saved, removed,
  }), [read, list, saved, removed]);

  return { controls, status };
}
