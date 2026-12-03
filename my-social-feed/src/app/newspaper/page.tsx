"use client";
import React, { useMemo, useState } from "react";
import Link from "next/link";
import ModeShell, { type ModeTheme } from "@/components/feedMode/ModeShell";
import WarningCover from "@/components/feedMode/WarningCover";
import AiLabelBadge from "@/components/AiLabelBadge";
import CommunityNote from "@/components/CommunityNote";
import PostActions from "@/components/PostActions";
import { postActionState } from "@/components/postActionState";
import { useFeed, type FeedTab } from "@/hooks/useFeed";
import { usePostInteractions } from "@/hooks/usePostInteractions";
import { PAGE_SIZE } from "@/lib/constants";
import { GALLERY_CELL_SIZES, srcSetFor } from "@/lib/imageVariants";
import { dateline, frontPage, type Story } from "./frontPage";

const INK = "#1d1b17";
const PAPER = "#f4efe3";
const RULE = "#bdb39c";
const SERIF = 'Georgia, "Times New Roman", serif';

const THEME: ModeTheme = {
  background: PAPER, text: INK, muted: "#6b6352", border: RULE,
  activeBackground: INK, activeText: PAPER, font: SERIF,
};

type Size = "lead" | "secondary" | "column";
const HEADLINE_SIZE: Record<Size, number> = { lead: 40, secondary: 24, column: 19 };

function Article({ story, size, index, interactions }: {
  story: Story;
  size: Size;
  index: number;
  interactions: ReturnType<typeof usePostInteractions>;
}) {
  const { post, headline, body, section } = story;
  const picture = post.image_urls?.[0] || post.image_url;
  const time = new Date(post.unix_timestamp * 1000).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
  return (
    <article id={`post-${post.id}`} data-testid={`story-${post.id}`} style={{ breakInside: "avoid", marginBottom: 24, paddingBottom: 16, borderBottom: `1px solid ${RULE}` }}>
      {section && (
        <div style={{ textTransform: "uppercase", letterSpacing: 1, fontSize: 11, color: THEME.muted, marginBottom: 4 }}>{section}</div>
      )}
      <WarningCover post={post} background="#e8e0cc">
        <h2 style={{ fontSize: HEADLINE_SIZE[size], lineHeight: 1.15, margin: "0 0 6px" }}>
          <Link href={`/post/${post.id}`} style={{ color: INK, textDecoration: "none" }}>{headline}</Link>
        </h2>
        <AiLabelBadge label={post.ai_label} />
        <div style={{ fontStyle: "italic", fontSize: 13, color: THEME.muted, marginBottom: 8 }}>
          By <Link href={`/profile/${post.username}`} style={{ color: THEME.muted }}>@{post.username}</Link> · {time}
        </div>
        {picture && size !== "column" && (
          <img src={picture} srcSet={srcSetFor(post.image_variants, picture)} sizes={GALLERY_CELL_SIZES} alt=""
            style={{ width: "100%", maxHeight: size === "lead" ? 420 : 220, objectFit: "cover", filter: "grayscale(0.35)", marginBottom: 8 }} />
        )}
        {body && <p style={{ margin: "0 0 8px", lineHeight: 1.55, fontSize: size === "lead" ? 17 : 15, whiteSpace: "pre-wrap" }}>{body}</p>}
        <CommunityNote postId={post.id} note={post.community_note} canAddNote={Boolean(interactions.token) && !post.is_me} />
      </WarningCover>
      <PostActions
        {...postActionState(post)}
        {...interactions}
        index={index}
        metadataExpanded={false}
        onToggleMetadata={() => undefined}
        variant="compact"
      />
    </article>
  );
}

/** Today's feed as a broadsheet front page (product roadmap Phase 5, the first mode on the framework). */
export default function NewspaperPage() {
  const [tab, setTab] = useState<FeedTab>("algo");
  const feed = useFeed(tab, PAGE_SIZE);
  const interactions = usePostInteractions(feed.setPosts);
  const page = useMemo(() => frontPage(feed.posts), [feed.posts]);
  const today = useMemo(() => dateline(new Date()), []);

  return (
    <ModeShell
      title={<span style={{ fontFamily: SERIF, fontSize: 44, letterSpacing: 1 }}>The Daily Shift</span>}
      subtitle={<div style={{ fontSize: 13, color: THEME.muted, borderTop: `2px solid ${INK}`, borderBottom: `1px solid ${INK}`, padding: "3px 0", marginTop: 6 }}>{today}</div>}
      theme={THEME}
      tab={tab}
      onTabChange={setTab}
      feed={feed}
      settingsPath="/settings/algo"
      loadingText="The presses are rolling…"
      emptyText="Nothing to print yet."
    >
      {page && (
        <div data-testid="front-page">
          <div style={{ display: "flex", flexWrap: "wrap", gap: 28, borderBottom: `3px double ${INK}`, marginBottom: 20 }}>
            <div style={{ flex: "2 1 420px", minWidth: 0 }}>
              <Article story={page.lead} size="lead" index={0} interactions={interactions} />
            </div>
            <div style={{ flex: "1 1 240px", minWidth: 0 }}>
              {page.secondary.map((s, i) => (
                <Article key={s.post.id} story={s} size="secondary" index={i + 1} interactions={interactions} />
              ))}
            </div>
          </div>
          <div style={{ columnWidth: 260, columnGap: 28, columnRule: `1px solid ${RULE}` }}>
            {page.columns.map((s, i) => (
              <Article key={s.post.id} story={s} size="column" index={i + 1 + page.secondary.length} interactions={interactions} />
            ))}
          </div>
        </div>
      )}
    </ModeShell>
  );
}
