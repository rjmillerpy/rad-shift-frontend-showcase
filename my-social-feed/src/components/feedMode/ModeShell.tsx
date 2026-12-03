"use client";
import React from "react";
import FloatingButtons from "@/components/FloatingButtons";
import { FEED_TABS, type Feed, type FeedTab } from "@/hooks/useFeed";

export interface ModeTheme {
  background: string;
  text: string;
  muted: string;
  border: string;
  /** The selected tab's background and text. */
  activeBackground: string;
  activeText: string;
  font?: string;
}

const TAB_LABELS: Record<FeedTab, string> = { algo: "Discover", following: "Following" };

interface Props {
  title: React.ReactNode;
  theme: ModeTheme;
  tab: FeedTab;
  onTabChange: (tab: FeedTab) => void;
  feed: Feed;
  /** The gear button's settings page; omitted when the mode has none of its own. */
  settingsPath?: string;
  loadingText?: string;
  emptyText?: string;
  maxWidth?: number;
  /** Under the title, before the tabs: a dateline, a subtitle. */
  subtitle?: React.ReactNode;
  /** The mode asks for more posts itself (a deck, a radio queue): no Load more button. */
  hideLoadMore?: boolean;
  /** The mode's own layout of feed.posts. */
  children: React.ReactNode;
}

/**
 * The frame every feed mode shares: header, Discover/Following tabs, the
 * loading, empty and error states, and "Load more". A mode supplies only
 * its theme and how it lays out the posts (product roadmap Phase 5).
 */
export default function ModeShell({
  title,
  theme,
  tab,
  onTabChange,
  feed,
  settingsPath,
  loadingText = "Loading…",
  emptyText = "No posts to display.",
  maxWidth = 1200,
  subtitle,
  hideLoadMore = false,
  children,
}: Props) {
  const { posts, loading, hasMore, error, loadMore } = feed;
  const quiet: React.CSSProperties = { color: theme.muted, textAlign: "center", padding: 40 };

  return (
    <div style={{ minHeight: "100vh", background: theme.background, color: theme.text, fontFamily: theme.font }}>
      <FloatingButtons feedSettingsPath={settingsPath} />
      <div style={{ padding: 20, maxWidth, margin: "0 auto" }}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
          <div>
            <h1 style={{ margin: 0, fontSize: 28, fontWeight: "bold" }}>{title}</h1>
            {subtitle}
          </div>
          <div role="tablist" aria-label="Feed" style={{ display: "flex", gap: 8 }}>
            {FEED_TABS.map((t) => (
              <button
                key={t}
                role="tab"
                aria-selected={tab === t}
                data-testid={`tab-${t}`}
                onClick={() => onTabChange(t)}
                style={{
                  padding: "6px 16px",
                  border: `1px solid ${theme.border}`,
                  borderRadius: 20,
                  background: tab === t ? theme.activeBackground : "transparent",
                  color: tab === t ? theme.activeText : theme.muted,
                  cursor: "pointer",
                  fontSize: 13,
                  fontFamily: "inherit",
                }}
              >
                {TAB_LABELS[t]}
              </button>
            ))}
          </div>
        </header>

        {error && <div role="alert" style={quiet}>{error}</div>}
        {!error && loading && posts.length === 0 && <div style={quiet}>{loadingText}</div>}
        {!error && !loading && posts.length === 0 && <div style={quiet}>{emptyText}</div>}

        {posts.length > 0 && children}

        {hasMore && !hideLoadMore && posts.length > 0 && (
          <div style={{ textAlign: "center", padding: 24, marginTop: 16 }}>
            <button
              data-testid="load-more"
              onClick={loadMore}
              style={{ padding: "10px 24px", background: "transparent", color: theme.muted, border: `1px solid ${theme.border}`, borderRadius: 8, cursor: "pointer", fontSize: 14, fontFamily: "inherit" }}
            >
              Load more
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
