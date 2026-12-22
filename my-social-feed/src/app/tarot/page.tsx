"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import ModeShell, { type ModeTheme } from "@/components/feedMode/ModeShell";
import SafePost from "@/components/feedMode/SafePost";
import { localDay } from "@/components/feedMode/seeded";
import { useFeed, type FeedTab } from "@/hooks/useFeed";
import { usePostInteractions } from "@/hooks/usePostInteractions";
import { PAGE_SIZE } from "@/lib/constants";
import { DRAW_FROM, drawSpread, type TarotCard } from "./spread";
import styles from "./tarot.module.css";

const THEME: ModeTheme = {
  background: "#1b1030",
  text: "#f1e8ff",
  muted: "#d0bfe8",
  border: "#4b3474",
  activeBackground: "#d8b45a",
  activeText: "#1b1030",
  font: "Georgia, serif",
};

function CardBack({ position }: { position: TarotCard["position"] }) {
  return (
    <>
      <span className={styles.border} aria-hidden="true" />
      <span className={styles.cornerStars} aria-hidden="true">
        <span>✧</span><span>✧</span>
        <span>✧</span><span>✧</span>
      </span>

      <span className={styles.constellation} aria-hidden="true">
        <span className={styles.moon}>☾</span>
        <span className={styles.orbit}>
          <span className={styles.sun}>✴</span>
        </span>
        <span className={styles.stars}>✦　·　✦</span>
      </span>

      <span className={styles.position}>{position}</span>
    </>
  );
}

export default function TarotPage() {
  const [tab, setTab] = useState<FeedTab>("algo");
  const feed = useFeed(tab, Math.max(PAGE_SIZE, DRAW_FROM));
  const interactions = usePostInteractions(feed.setPosts);
  const today = useMemo(() => localDay(new Date()), []);
  const spread = useMemo(() => drawSpread(feed.posts, today), [feed.posts, today]);
  const [turned, setTurned] = useState<ReadonlySet<string>>(new Set());

  const changeTab = (next: FeedTab) => {
    setTab(next);
    setTurned(new Set());
  };

  const turn = (card: TarotCard) => {
    setTurned((previous) => new Set(previous).add(card.position));
  };

  return (
    <ModeShell
      title="Tarot"
      theme={THEME}
      tab={tab}
      onTabChange={changeTab}
      feed={feed}
      settingsPath="/settings/algo"
      loadingText="Shuffling the deck…"
      emptyText="The cards are silent today."
      hideLoadMore
      maxWidth={1040}
      subtitle={
        <div className={styles.intro}>
          <p>Choose a card to reveal a post from your feed.</p>
          <small>Today&apos;s spread is drawn at random, just for fun.</small>
        </div>
      }
    >
      <div data-testid="tarot-spread" className={styles.spread}>
        {spread.map((card, index) => {
          const { post } = card;

          if (!turned.has(card.position)) {
            return (
              <button
                key={card.position}
                className={styles.back}
                type="button"
                onClick={() => turn(card)}
                aria-label={`Turn over the ${card.position} card`}
              >
                <CardBack position={card.position} />
              </button>
            );
          }

          return (
            <article
              key={card.position}
              data-post-surface="paper"
              data-testid={`tarot-${card.position.toLowerCase()}`}
              className={styles.face}
            >
              <div className={styles.facePosition}>{card.position}</div>
              <h2>{card.arcana}</h2>

              <SafePost
                post={post}
                index={index}
                interactions={interactions}
                variant="standard"
                coverBackground="#eadfc8"
              >
                <p className={`${styles.words} keep-case`}>{post.text}</p>
                <div className={styles.author}>
                  — <Link className="keep-case" href={`/profile/${post.username}`}>@{post.username}</Link>
                </div>
              </SafePost>
            </article>
          );
        })}
      </div>
    </ModeShell>
  );
}
