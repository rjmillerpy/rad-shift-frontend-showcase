"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import ModeShell, { type ModeTheme } from "@/components/feedMode/ModeShell";
import SafePost from "@/components/feedMode/SafePost";
import { useFeed, type FeedTab } from "@/hooks/useFeed";
import { usePostInteractions } from "@/hooks/usePostInteractions";
import { PAGE_SIZE } from "@/lib/constants";
import { cardFace, needsMore, nextCard, previousCard } from "./cards";
import styles from "./deck.module.css";

const FELT = "#0f5132";
const THEME: ModeTheme = {
  background: FELT,
  text: "#f4f1e8",
  muted: "#cce2d3",
  border: "#719e85",
  activeBackground: "#f4f1e8",
  activeText: FELT,
};

function Corner({
  rank, suit, color, flip = false,
}: {
  rank: string;
  suit: string;
  color: string;
  flip?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className={styles.corner}
      data-flip={flip}
      style={{ color }}
    >
      <div>{rank}</div>
      <div>{suit}</div>
    </div>
  );
}

export default function DeckPage() {
  const [tab, setTab] = useState<FeedTab>("algo");
  const feed = useFeed(tab, PAGE_SIZE);
  const interactions = usePostInteractions(feed.setPosts);
  const [index, setIndex] = useState(0);
  const { posts, hasMore, loadMore, loading } = feed;
  const current = Math.max(0, Math.min(index, posts.length - 1));

  const changeTab = (nextTab: FeedTab) => {
    setTab(nextTab);
    setIndex(0);
  };

  const next = useCallback(() => {
    setIndex((previous) => nextCard(previous, posts.length));
  }, [posts.length]);

  const previous = useCallback(() => {
    setIndex((value) => previousCard(Math.min(value, posts.length - 1)));
  }, [posts.length]);

  useEffect(() => {
    if (posts.length && !loading && needsMore(current, posts.length, hasMore)) {
      loadMore();
    }
  }, [current, posts.length, hasMore, loadMore, loading]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      if (
        event.target instanceof Element &&
        event.target.closest(
          "input,textarea,select,[contenteditable=true],[role=dialog],[role=tab],video,audio",
        )
      ) return;

      if (event.key === "ArrowRight") next();
      if (event.key === "ArrowLeft") previous();
    }

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, previous]);

  const post = posts[current];
  const face = post ? cardFace(post) : null;
  const picture = post?.image_urls?.[0] || post?.image_url;
  const ink = face?.red ? "#a3211d" : "#1b1b1b";

  return (
    <ModeShell
      title={<span className={styles.title}>Deck of Cards</span>}
      theme={THEME}
      tab={tab}
      onTabChange={changeTab}
      feed={feed}
      settingsPath="/settings/algo"
      loadingText="Shuffling…"
      emptyText="The deck is empty."
      maxWidth={640}
      hideLoadMore
    >
      {post && face && (
        <div className={styles.hand}>
          <article
            key={post.id}
            className={styles.card}
            data-post-surface="paper"
            data-testid="deck-card"
            aria-label={`${face.rank} of ${face.suit}, post by ${post.username}`}
          >
            <Corner rank={face.rank} suit={face.suit} color={ink} />
            <Corner rank={face.rank} suit={face.suit} color={ink} flip />

            <div
              className={styles.reader}
              tabIndex={0}
              role="region"
              aria-label="Card content"
            >
              <SafePost
                post={post}
                index={current}
                interactions={interactions}
                variant="standard"
                coverBackground="#efe9da"
              >
                {picture && (
                  <Image
                    src={picture}
                    width={720}
                    height={450}
                    unoptimized
                    sizes="380px"
                    alt=""
                    className={styles.picture}
                  />
                )}

                <p className={`${styles.words} keep-case`}>{post.text}</p>

                <div className={styles.author}>
                  <Link className="keep-case" href={`/profile/${post.username}`} style={{ color: ink }}>
                    @{post.username}
                  </Link>
                </div>
              </SafePost>
            </div>
          </article>

          <div className={styles.controls}>
            <button type="button" onClick={previous} disabled={current === 0}>
              ← Previous
            </button>
            <span data-testid="deck-position" aria-live="polite">
              {current + 1} of {posts.length}{hasMore ? "+" : ""}
            </span>
            <button
              type="button"
              onClick={next}
              disabled={current >= posts.length - 1}
            >
              Draw next →
            </button>
          </div>
        </div>
      )}
    </ModeShell>
  );
}
