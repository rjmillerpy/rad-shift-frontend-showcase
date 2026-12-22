"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import ModeShell, { type ModeTheme } from "@/components/feedMode/ModeShell";
import SafePost from "@/components/feedMode/SafePost";
import { useFeed, type FeedTab } from "@/hooks/useFeed";
import { usePostInteractions } from "@/hooks/usePostInteractions";
import { MAX_PINS, describeThread, pinStyle, threadsBetween } from "./board";
import styles from "./board.module.css";

const THEME: ModeTheme = {
  background: "#2b1d12",
  text: "#f3e9d8",
  muted: "#d7c6ab",
  border: "#6b4f35",
  activeBackground: "#f3e9d8",
  activeText: "#2b1d12",
  font: "'Courier New', monospace",
};

type Point = { x: number; y: number };

function NoteText({ text }: { text: string }) {
  const paragraph = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [long, setLong] = useState(false);

  useLayoutEffect(() => {
    const element = paragraph.current;
    if (!element || expanded) return;

    const check = () => setLong(element.scrollHeight > element.clientHeight + 1);
    check();

    if (typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(check);
    observer.observe(element);
    return () => observer.disconnect();
  }, [text, expanded]);

  return (
    <>
      <p
        ref={paragraph}
        className={`${styles.words} keep-case`}
        data-expanded={expanded}
      >
        {text}
      </p>
      {long && (
        <button
          type="button"
          className={styles.readMore}
          aria-expanded={expanded}
          onClick={() => setExpanded((previous) => !previous)}
        >
          {expanded ? "Show less" : "Read more"}
        </button>
      )}
    </>
  );
}

export default function ConspiracyPage() {
  const [tab, setTab] = useState<FeedTab>("algo");
  const feed = useFeed(tab, MAX_PINS);
  const interactions = usePostInteractions(feed.setPosts);
  const [start, setStart] = useState(0);
  const [requestedStart, setRequestedStart] = useState<number | null>(null);

  const pinned = useMemo(
    () => feed.posts.slice(start, start + MAX_PINS),
    [feed.posts, start],
  );

  const threads = useMemo(() => threadsBetween(pinned), [pinned]);
  const boardRef = useRef<HTMLDivElement>(null);
  const [pins, setPins] = useState<Record<number, Point>>({});
  const [size, setSize] = useState({ width: 0, height: 0 });

  const measure = useCallback(() => {
    const board = boardRef.current;
    if (!board) return;

    const origin = board.getBoundingClientRect();
    const next: Record<number, Point> = {};

    board.querySelectorAll<HTMLElement>("[data-pin]").forEach((element) => {
      const rect = element.getBoundingClientRect();
      next[Number(element.dataset.pin)] = {
        x: rect.left - origin.left - board.clientLeft + rect.width / 2,
        y: rect.top - origin.top - board.clientTop + rect.height / 2,
      };
    });

    setPins(next);
    setSize({ width: board.clientWidth, height: board.clientHeight });
  }, []);

  useLayoutEffect(() => {
    measure();
    const board = boardRef.current;
    if (!board || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(measure);
    observer.observe(board);
    board.querySelectorAll("article").forEach((note) => observer.observe(note));

    return () => observer.disconnect();
  }, [measure, pinned]);

  useEffect(() => {
    if (requestedStart === null) return;

    if (feed.posts.length > requestedStart) {
      setStart(requestedStart);
      setRequestedStart(null);
    } else if (feed.error || (!feed.hasMore && !feed.loading)) {
      setRequestedStart(null);
    }
  }, [requestedStart, feed.posts.length, feed.loading, feed.hasMore, feed.error]);

  const changeTab = (next: FeedTab) => {
    setStart(0);
    setRequestedStart(null);
    setTab(next);
  };

  const anotherBoard = () => {
    const next = start + MAX_PINS;
    if (next < feed.posts.length) {
      setStart(next);
    } else if (feed.hasMore) {
      setRequestedStart(next);
      feed.loadMore();
    } else if (start > 0) {
      setStart(0);
    } else {
      changeTab(tab === "algo" ? "following" : "algo");
    }
  };

  const posterOf = (id: number) =>
    pinned.find((post) => post.id === id)?.username ?? "";

  const noConnections = threads.length === 0;
  const hasNext = start + MAX_PINS < feed.posts.length || feed.hasMore;

  return (
    <ModeShell
      title="Conspiracy Board"
      theme={THEME}
      tab={tab}
      onTabChange={changeTab}
      feed={feed}
      settingsPath="/settings/algo"
      loadingText="Pinning it all up…"
      emptyText="Nothing to connect. Yet."
      maxWidth={1100}
      hideLoadMore
      subtitle={
        <p className={styles.subtitle}>
          Red string links posts that share a hashtag, a mention or an author.
        </p>
      }
    >
      <div className={styles.boardControls}>
        <span role="status">
          {noConnections
            ? "No connections on this board."
            : `${threads.length} ${threads.length === 1 ? "connection" : "connections"} across ${pinned.length} notes`}
        </span>

        <button
          type="button"
          onClick={anotherBoard}
          disabled={feed.loading || requestedStart !== null}
          className={styles.another}
        >
          {requestedStart !== null
            ? "Pinning…"
            : hasNext || start > 0
              ? "Another board"
              : tab === "algo"
                ? "Try Following"
                : "Try Discover"}
        </button>
      </div>

      <div
        ref={boardRef}
        data-testid="cork-board"
        className={styles.board}
      >
        <svg
          aria-hidden="true"
          width={size.width}
          height={size.height}
          className={styles.strings}
        >
          {threads.map((thread) => {
            const a = pins[thread.from];
            const b = pins[thread.to];
            if (!a || !b) return null;

            return (
              <line
                key={`${thread.from}-${thread.to}`}
                x1={a.x}
                y1={a.y}
                x2={b.x}
                y2={b.y}
                stroke="#9e201b"
                strokeWidth={2.5}
                strokeLinecap="round"
              />
            );
          })}
        </svg>

        {pinned.map((post, index) => {
          const look = pinStyle(post.id);

          return (
            <article
              key={post.id}
              data-post-surface="paper"
              data-testid={`note-${post.id}`}
              className={styles.note}
              style={{ transform: `rotate(${look.tilt * 0.45}deg)` }}
            >
              <span
                data-pin={post.id}
                aria-hidden="true"
                className={styles.pin}
                style={{ backgroundColor: look.pin }}
              />

              <SafePost
                post={post}
                index={start + index}
                interactions={interactions}
                coverBackground="#f1e8c8"
                variant="compact"
              >
                <NoteText text={post.text} />
                <div className={styles.author}>
                  <Link className="keep-case" href={`/profile/${post.username}`}>@{post.username}</Link>
                </div>
              </SafePost>
            </article>
          );
        })}
      </div>

      <section aria-label="Connections" className={styles.connections}>
        <h2>The connections ({threads.length})</h2>
        {noConnections ? (
          <p>
            These posts share no visible hashtag, mention or author.
          </p>
        ) : (
          <ul data-testid="connections">
            {threads.map((thread) => (
              <li key={`${thread.from}-${thread.to}`}>
                {describeThread(thread, posterOf)}
              </li>
            ))}
          </ul>
        )}
      </section>
    </ModeShell>
  );
}
