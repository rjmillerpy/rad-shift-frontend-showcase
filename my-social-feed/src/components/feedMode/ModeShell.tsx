"use client";

import React, { useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import FloatingButtons from "@/components/FloatingButtons";
import { FEED_TABS, type Feed, type FeedTab } from "@/hooks/useFeed";
import { useAuth } from "@/hooks/useAuth";
import { useReadingSettings } from "@/hooks/useReadingSettings";
import {
  ReadingViewSwitch,
  StoppingPoint,
  TuneLink,
} from "./ReadingControls";
import RecallCard from "./RecallCard";
import SavedForLaterCard from "./SavedForLaterCard";
import OtherSideCard, { useOtherSide } from "./OtherSideCard";
import { OtherSideSlot, otherSideAnchor, type OtherSidePlacement } from "./OtherSideSlot";
import SafePost from "./SafePost";
import Link from "next/link";
import styles from "./reading.module.css";

export interface ModeTheme {
  background: string;
  text: string;
  muted: string;
  border: string;
  activeBackground: string;
  activeText: string;
  font?: string;
}

const TAB_LABELS: Record<FeedTab, string> = {
  algo: "my algo",
  following: "Following",
};

interface Props {
  title: React.ReactNode;
  theme: ModeTheme;
  tab: FeedTab;
  onTabChange: (tab: FeedTab) => void;
  feed: Feed;
  settingsPath?: string;
  loadingText?: string;
  emptyText?: string;
  maxWidth?: number;
  subtitle?: React.ReactNode;
  hideLoadMore?: boolean;
  children: React.ReactNode;
}

export default function ModeShell({
  title,
  theme,
  tab,
  onTabChange,
  feed,
  settingsPath,
  loadingText = "loading…",
  emptyText = "no posts yet.",
  maxWidth = 1200,
  subtitle,
  hideLoadMore = false,
  children,
}: Props) {
  const {
    posts,
    loading,
    loadingMore,
    hasMore,
    error,
    loadMore,
    atStoppingPoint,
    showFiveMore,
    setSelfManaged,
  } = feed;

  const { readingView } = useReadingSettings();
  const reducedMotion = useReducedMotion();
  const markerId = React.useId();
  const { token } = useAuth();
  const path = typeof window === "undefined" ? "" : window.location.pathname;
  const afterId = otherSideAnchor(
    posts,
    hideLoadMore,
    `${path}/${settingsPath ?? ""}`,
  );
  const { post: other, dismissed, dismiss } = useOtherSide(
    afterId !== null && !error,
    token,
  );
  const placement: OtherSidePlacement | null = afterId !== null && other && !error &&
    !posts.some(post => post.id === other.id)
    ? {
        afterId,
        render: interactions => (
          <OtherSideCard
            key={other.id}
            post={other}
            dismissed={dismissed}
            dismiss={dismiss}
          >
            <SafePost post={other} index={20} interactions={interactions}>
              <Link href={`/post/${other.id}`} className="rs-words-link">
                <p className="rs-words keep-case">
                  {other.text || "open post"}
                </p>
              </Link>
            </SafePost>
          </OtherSideCard>
        ),
      }
    : null;

  // Decks, queues and other self-managed modes need every fetched post.
  useEffect(() => {
    setSelfManaged?.(hideLoadMore);

    return () => {
      if (hideLoadMore) setSelfManaged?.(false);
    };
  }, [hideLoadMore, setSelfManaged]);

  const quiet: React.CSSProperties = {
    color: theme.muted,
    textAlign: "center",
    padding: 40,
  };

  const showStop = !hideLoadMore &&
    atStoppingPoint &&
    showFiveMore &&
    posts.length > 0;

  return (
    <div
      className="rs-mode-frame"
      data-reading-view={readingView ? "on" : undefined}
      style={{
        minHeight: "100vh",
        background: theme.background,
        color: theme.text,
        fontFamily: theme.font,
      }}
    >
      <FloatingButtons feedSettingsPath={settingsPath} />

      <div style={{ padding: 20, maxWidth, margin: "0 auto" }}>
        <header
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 12,
            marginBottom: 16,
          }}
        >
          <div>
            <h1 style={{ margin: 0, fontSize: 28, fontWeight: "bold" }}>
              {title}
            </h1>
            {subtitle}
          </div>

          <div className={styles.headerControls}>
            <ReadingViewSwitch />

            <div className={styles.tabGroup}>
              <div
                role="tablist"
                aria-label="Feed"
                className="rs-mode-tabs"
              >
                {FEED_TABS.map((t) => (
                  <button
                    key={t}
                    type="button"
                    className="rs-mode-control"
                    role="tab"
                    aria-selected={tab === t}
                    tabIndex={tab === t ? 0 : -1}
                    data-testid={`tab-${t}`}
                    onClick={() => onTabChange(t)}
                    onKeyDown={(event) => {
                      if (
                        !["ArrowLeft", "ArrowRight", "Home", "End"]
                          .includes(event.key)
                      ) {
                        return;
                      }

                      event.preventDefault();
                      event.stopPropagation();

                      const next = event.key === "Home"
                        ? 0
                        : event.key === "End"
                          ? FEED_TABS.length - 1
                          : (
                            FEED_TABS.indexOf(t) +
                            (event.key === "ArrowRight" ? 1 : -1) +
                            FEED_TABS.length
                          ) % FEED_TABS.length;

                      const target = FEED_TABS[next];
                      if (!target) return;

                      onTabChange(target);

                      event.currentTarget.parentElement
                        ?.querySelectorAll("button")[next]?.focus();
                    }}
                    style={{
                      position: "relative",
                      isolation: "isolate",
                      background: reducedMotion && tab === t
                        ? theme.activeBackground
                        : "transparent",
                      color: tab === t
                        ? theme.activeText
                        : theme.text,
                    }}
                  >
                    {tab === t && !reducedMotion && (
                      <motion.span
                        aria-hidden="true"
                        layoutId={markerId}
                        transition={{
                          duration: 0.18,
                          ease: "easeOut",
                        }}
                        style={{
                          position: "absolute",
                          inset: 0,
                          zIndex: -1,
                          borderRadius: "inherit",
                          background: theme.activeBackground,
                          pointerEvents: "none",
                        }}
                      />
                    )}
                    {TAB_LABELS[t]}
                  </button>
                ))}
              </div>

              <TuneLink />
            </div>
          </div>
        </header>

        <RecallCard />
        <SavedForLaterCard />

        <AnimatePresence initial={false}>
          <motion.div
            key={tab}
            initial={reducedMotion ? false : { opacity: 0 }}
            animate={reducedMotion ? undefined : { opacity: 1 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
          >
            {error && <div role="alert" style={quiet}>{error}</div>}

            {!error && loading && posts.length === 0 && (
              <div style={quiet}>{loadingText}</div>
            )}

            {!error && !loading && posts.length === 0 && (
              <div style={quiet}>{emptyText}</div>
            )}

            {posts.length > 0 && (
              <OtherSideSlot.Provider value={placement}>
                {children}
              </OtherSideSlot.Provider>
            )}
          </motion.div>
        </AnimatePresence>

        {showStop && showFiveMore ? (
          <StoppingPoint
            count={posts.length}
            onMore={showFiveMore}
          />
        ) : (
          !hideLoadMore &&
          (hasMore || Boolean(error)) &&
          !loading && (
            <div
              style={{
                textAlign: "center",
                padding: 24,
                marginTop: 16,
              }}
            >
              <button
                type="button"
                className="rs-mode-control"
                data-testid="load-more"
                disabled={loadingMore}
                onClick={loadMore}
                style={{
                  minWidth: 44,
                  minHeight: 44,
                  padding: "10px 24px",
                  background: "transparent",
                  color: theme.text,
                  border: "1px solid currentColor",
                  borderRadius: 8,
                  fontSize: 14,
                  fontFamily: "inherit",
                }}
              >
                {loadingMore
                  ? "loading…"
                  : error
                    ? "try again"
                    : "load more"}
              </button>
            </div>
          )
        )}
      </div>
    </div>
  );
}
