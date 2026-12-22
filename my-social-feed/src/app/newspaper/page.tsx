"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import ModeShell, { type ModeTheme } from "@/components/feedMode/ModeShell";
import SafePost, { type Interactions } from "@/components/feedMode/SafePost";
import { useFeed, type FeedTab } from "@/hooks/useFeed";
import { usePostInteractions } from "@/hooks/usePostInteractions";
import { PAGE_SIZE } from "@/lib/constants";
import { useBrowserValue } from "@/hooks/useBrowserValue";
import { dateline, frontPage, type Story } from "./frontPage";
import styles from "./newspaper.module.css";

const THEME: ModeTheme = {
  background: "#f4efe3",
  text: "#1d1b17",
  muted: "#655e4e",
  border: "#bdb39c",
  activeBackground: "#1d1b17",
  activeText: "#f4efe3",
  font: 'Georgia, "Times New Roman", serif',
};

type Size = "lead" | "secondary" | "column";

function Article({
  story,
  size,
  index,
  interactions,
}: {
  story: Story;
  size: Size;
  index: number;
  interactions: Interactions;
}) {
  const { post, headline, body, section } = story;
  const picture = post.image_urls?.[0] || post.image_url;
  const time = new Date(post.unix_timestamp * 1000).toLocaleTimeString(
    undefined,
    { hour: "numeric", minute: "2-digit" },
  );

  const copy = headline.endsWith("…") && body === post.text.trim()
    ? body.slice(headline.length - 1).trimStart()
    : body;

  return (
    <article
      data-post-surface="paper"
      id={`post-${post.id}`}
      data-testid={`story-${post.id}`}
      data-size={size}
      className={styles.article}
    >
      <SafePost
        post={post}
        index={index}
        interactions={interactions}
        variant={size === "lead" ? "standard" : "compact"}
        coverBackground="#e8e0cc"
      >
        {section && <div className={styles.section}>{section}</div>}

        <h2 className={styles.headline}>
          <Link href={`/post/${post.id}`}>
            {headline ? <span className="keep-case">{headline}</span> : <span>{picture ? "Photo post" : "Open post"}</span>}
          </Link>
        </h2>

        <div className={`rs-post-byline ${styles.byline}`}>
          By <Link className="keep-case" href={`/profile/${post.username}`}>@{post.username}</Link>
          {" · "}
          <time dateTime={new Date(post.unix_timestamp * 1000).toISOString()}>
            {time}
          </time>
        </div>

        {picture && size !== "column" && (
          <div className={styles.picture}>
            <Image
              src={picture}
              alt=""
              width={900}
              height={560}
              unoptimized
              sizes="(max-width: 700px) 100vw, 550px"
            />
          </div>
        )}

        {copy && <p className={`${styles.body} keep-case`}>{copy}</p>}

        {(copy || headline.endsWith("…")) && (
          <Link className={styles.continue} href={`/post/${post.id}`}>
            Read full post
          </Link>
        )}
      </SafePost>
    </article>
  );
}

export default function NewspaperPage() {
  const [tab, setTab] = useState<FeedTab>("algo");
  const feed = useFeed(tab, PAGE_SIZE);
  const interactions = usePostInteractions(feed.setPosts);
  const page = useMemo(() => frontPage(feed.posts), [feed.posts]);
  const today = useBrowserValue(() => dateline(new Date()));

  return (
    <ModeShell
      title={<span className={styles.masthead}>The Daily Shift</span>}
      subtitle={<div className={styles.dateline}>{today ?? "\u00a0"}</div>}
      theme={THEME}
      tab={tab}
      onTabChange={setTab}
      feed={feed}
      settingsPath="/settings/algo"
      loadingText="The presses are rolling…"
      emptyText="Nothing to print yet."
    >
      {page && (
        <div data-testid="front-page" className={styles.frontPage}>
          <div className={styles.topStories}>
            <Article
              story={page.lead}
              size="lead"
              index={0}
              interactions={interactions}
            />

            {page.secondary.map((story, index) => (
              <Article
                key={story.post.id}
                story={story}
                size="secondary"
                index={index + 1}
                interactions={interactions}
              />
            ))}

            {page.columns.slice(0, 1).map((story) => (
              <Article
                key={story.post.id}
                story={story}
                size="secondary"
                index={page.secondary.length + 1}
                interactions={interactions}
              />
            ))}
          </div>

          {page.columns.length > 1 && (
            <div className={styles.columns}>
              {page.columns.slice(1).map((story, index) => (
                <Article
                  key={story.post.id}
                  story={story}
                  size="column"
                  index={index + page.secondary.length + 2}
                  interactions={interactions}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </ModeShell>
  );
}
