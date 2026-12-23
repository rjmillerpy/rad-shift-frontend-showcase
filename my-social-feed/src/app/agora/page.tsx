"use client";

import { Fragment, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import {
  AI_TAG,
  briefText,
  isAiLabelled,
  showsMedia,
} from "@/components/feedMode/postSafety";
import { BriefText, WarningLabel } from "@/components/feedMode/BriefText";
import FloatingButtons from "@/components/FloatingButtons";
import {
  ReadingViewSwitch,
  StoppingPoint,
  TuneLink,
} from "@/components/feedMode/ReadingControls";
import SavedForLaterCard from "@/components/feedMode/SavedForLaterCard";
import OtherSideCard, { useOtherSide } from "@/components/feedMode/OtherSideCard";
import { otherSideAnchor } from "@/components/feedMode/OtherSideSlot";
import readingStyles from "@/components/feedMode/reading.module.css";
import { clipText as truncate } from "@/lib/clipText";
import { DEFAULT_AVATAR } from "@/lib/config";
import { proxyIfNeeded } from "@/lib/utils";
import { useAuth } from "@/hooks/useAuth";
import { useFeed } from "@/hooks/useFeed";
import { useReadingSettings } from "@/hooks/useReadingSettings";
import {
  AGORA_TABS,
  type AgoraTabKey,
  LIST_ROW_PREVIEW_CHARS,
  POSTS_PER_PAGE,
} from "./constants";
import styles from "./agora.module.css";

function splitPreview(text: string) {
  const newline = text.indexOf("\n");

  if (newline > 0 && newline <= LIST_ROW_PREVIEW_CHARS) {
    return {
      subject: text.slice(0, newline),
      excerpt: truncate(text.slice(newline + 1).trim(), 220),
    };
  }

  if (text.length <= LIST_ROW_PREVIEW_CHARS) {
    return { subject: text, excerpt: "" };
  }

  const space = text.lastIndexOf(" ", LIST_ROW_PREVIEW_CHARS);
  const boundary = space > 0 ? space : LIST_ROW_PREVIEW_CHARS;

  return {
    subject: text.slice(0, boundary),
    excerpt: truncate(text.slice(boundary).trimStart(), 220),
  };
}

export default function AgoraPage() {
  const router = useRouter();
  const { token } = useAuth();
  const { readingView, stopAfter } = useReadingSettings();

  const [tab, setTab] = useState<AgoraTabKey>("algo");
  const [page, setPage] = useState(0);
  const [pendingPage, setPendingPage] = useState<number | null>(null);

  const {
    posts,
    loading,
    loadingMore,
    error,
    hasMore,
    loadMore,
    atStoppingPoint,
    showFiveMore,
  } = useFeed(tab, POSTS_PER_PAGE);

  const afterId = otherSideAnchor(posts, false, "/agora");
  const { post: other, dismissed, dismiss } = useOtherSide(
    afterId !== null && !error,
    token,
  );
  const suggestion = afterId !== null && other && !error &&
    !posts.some(post => post.id === other.id)
    ? other
    : null;

  useEffect(() => {
    setPage(0);
    setPendingPage(null);
  }, [tab, token, stopAfter]);

  useEffect(() => {
    if (pendingPage === null) return;

    if (posts.length > pendingPage * POSTS_PER_PAGE) {
      setPage(pendingPage);
      setPendingPage(null);
    } else if (error || (!hasMore && !loadingMore)) {
      setPendingPage(null);
    }
  }, [pendingPage, posts.length, error, hasMore, loadingMore]);

  const start = page * POSTS_PER_PAGE;

  // With a limit, keep the five newly requested posts in the same list.
  // With no limit, retain Agora's original page-at-a-time navigation.
  const visiblePosts = stopAfter === 0
    ? posts.slice(start, start + POSTS_PER_PAGE)
    : posts.slice(start);

  const hasBufferedPage = posts.length > start + POSTS_PER_PAGE;

  const showStop = stopAfter !== 0 &&
    atStoppingPoint &&
    showFiveMore &&
    visiblePosts.length > 0 &&
    start + visiblePosts.length === posts.length;

  function nextPage() {
    if (loading || loadingMore || pendingPage !== null) return;

    const next = page + 1;

    if (posts.length > next * POSTS_PER_PAGE) {
      setPage(next);
      return;
    }

    if (!hasMore && !error) return;

    setPendingPage(next);
    loadMore();
  }

  return (
    <div
      className={styles.forum}
      data-reading-view={readingView ? "on" : undefined}
    >
      <FloatingButtons feedSettingsPath="/settings/agora" />

      <header className={styles.header}>
        <div className={styles.inner}>
          <h1>agora</h1>
          {token ? (
            <Link href="/profile">my profile</Link>
          ) : (
            <Link href="/login">log in / register</Link>
          )}
        </div>
      </header>

      <nav aria-label="Breadcrumb" className={styles.breadcrumb}>
        <div className={styles.inner}>
          <Link href="/">home</Link>
          <span aria-hidden="true"> &gt; </span>
          <strong>agora forum</strong>
        </div>
      </nav>

      <div className={styles.content}>
        <div className={readingStyles.forumTabs}>
          {AGORA_TABS.map((item) => (
            <button
              type="button"
              key={item.key}
              data-testid={`tab-${item.key}`}
              aria-pressed={tab === item.key}
              onClick={() => {
                if (item.key === tab) return;
                setTab(item.key);
                setPage(0);
                setPendingPage(null);
              }}
            >
              {item.label}
            </button>
          ))}

          <TuneLink />

          <div className={readingStyles.forumSwitch}>
            <ReadingViewSwitch />
          </div>
        </div>

        <SavedForLaterCard />

        {error && (
          <div role="alert" className={styles.empty}>
            <p>couldn&apos;t load posts.</p>
            <button
              type="button"
              style={{ minWidth: 44, minHeight: 44 }}
              onClick={loadMore}
              disabled={loadingMore}
            >
              try again
            </button>
          </div>
        )}

        <table
          data-testid="forum-table"
          className={`${styles.table} ${readingStyles.readingTable}`}
          aria-label="Agora Forum"
          aria-busy={loading || Boolean(loadingMore)}
        >
          <thead>
            <tr>
              {!readingView && <th scope="col">#</th>}
              <th scope="col">post</th>
              <th scope="col">author</th>
              {!readingView && <th scope="col">replies</th>}
              <th scope="col">date</th>
            </tr>
          </thead>

          <tbody>
            {!visiblePosts.length ? (
              <tr>
                <td
                  colSpan={readingView ? 3 : 5}
                  className={styles.empty}
                >
                  {loading
                    ? "loading posts…"
                    : error
                      ? "couldn’t load posts."
                      : "no posts yet."}
                </td>
              </tr>
            ) : visiblePosts.map((post, index) => {
              const postNum = start + index + 1;
              const postedAt = new Date(post.unix_timestamp * 1000);

              const preview = briefText(
                post,
                truncate(post.text, LIST_ROW_PREVIEW_CHARS),
              );

              const readingPreview = splitPreview(
                briefText(post, post.text) ?? "",
              );

              const media = showsMedia(post);
              const replyCount = post.replies_count ?? 0;

              const row = (
                <tr
                  data-testid={`post-row-${post.id}`}
                  className={styles.row}
                  onClick={(event) => {
                    if (
                      event.target instanceof Element &&
                      event.target.closest("a")
                    ) {
                      return;
                    }

                    router.push(`/agora/${post.id}`);
                  }}
                >
                  {!readingView && (
                    <td className={styles.number}>{postNum}</td>
                  )}

                  <td className={styles.post}>
                    <Link
                      className={
                        readingView
                          ? `${styles.subject} ${readingStyles.readingSubject}`
                          : styles.subject
                      }
                      href={`/agora/${post.id}`}
                    >
                      {readingView ? (
                        post.content_warning ? (
                          <WarningLabel warning={post.content_warning} />
                        ) : readingPreview.subject ? (
                          <span className="keep-case">
                            {readingPreview.subject}
                          </span>
                        ) : (
                          "open post"
                        )
                      ) : preview ? (
                        <BriefText
                          post={post}
                          text={truncate(post.text, LIST_ROW_PREVIEW_CHARS)}
                        />
                      ) : (
                        "open post"
                      )}
                    </Link>

                    {readingView && !post.content_warning && readingPreview.excerpt && (
                      <p className={readingStyles.excerpt}>
                        <span className="keep-case">
                          {readingPreview.excerpt}
                        </span>
                      </p>
                    )}

                    {!readingView && (
                      <div className={styles.labels}>
                        {isAiLabelled(post) && (
                          <strong className="keep-case">[{AI_TAG}]</strong>
                        )}
                        {post.automated && <strong>[automated]</strong>}
                        {media && post.image_url && <span>[img]</span>}
                        {media && post.video_url && <span>[video]</span>}
                        {media && post.audio_url && <span>[audio]</span>}
                      </div>
                    )}
                  </td>

                  <td className={styles.author}>
                    <Link href={`/profile/${post.username}`}>
                      {!readingView && (
                        <Image
                          src={
                            proxyIfNeeded(
                              post.profile_picture_url || DEFAULT_AVATAR,
                            ) ?? DEFAULT_AVATAR
                          }
                          width={30}
                          height={30}
                          alt=""
                          unoptimized
                        />
                      )}

                      <span className="keep-case">{post.username}</span>
                    </Link>
                  </td>

                  {!readingView && (
                    <td className={styles.stats}>
                      <div>
                        <span>
                          {replyCount} {replyCount === 1 ? "reply" : "replies"}
                        </span>
                      </div>
                    </td>
                  )}

                  <td className={styles.date}>
                    <time dateTime={postedAt.toISOString()}>
                      <span>{postedAt.toLocaleDateString()}</span>
                      <span>{postedAt.toLocaleTimeString()}</span>
                    </time>
                  </td>
                </tr>
              );

              return (
                <Fragment key={post.id}>
                  {row}
                  {postNum === 20 && post.id === afterId && suggestion && (
                    <tr>
                      <td colSpan={readingView ? 3 : 5}>
                        <OtherSideCard
                          key={suggestion.id}
                          post={suggestion}
                          dismissed={dismissed}
                          dismiss={dismiss}
                        >
                          <Link
                            href={`/agora/${suggestion.id}`}
                            className={
                              readingView
                                ? `${styles.subject} ${readingStyles.readingSubject}`
                                : styles.subject
                            }
                          >
                            {suggestion.content_warning ? (
                              <WarningLabel warning={suggestion.content_warning} />
                            ) : suggestion.text ? (
                              <BriefText
                                post={suggestion}
                                text={truncate(suggestion.text, LIST_ROW_PREVIEW_CHARS)}
                              />
                            ) : (
                              "open post"
                            )}
                          </Link>
                          <div className={`${styles.author} ${styles.suggestionAuthor}`}>
                            <Link href={`/profile/${suggestion.username}`}>
                              <span className="keep-case">{suggestion.username}</span>
                            </Link>
                          </div>
                        </OtherSideCard>
                      </td>
                    </tr>
                  )}
                </Fragment>
              );
            })}
          </tbody>
        </table>

        {showStop && showFiveMore ? (
          <>
            {page > 0 && (
              <div className={styles.pagination}>
                <button
                  type="button"
                  data-testid="prev-page"
                  onClick={() => setPage((previous) => previous - 1)}
                  disabled={loading || loadingMore}
                  style={{ minWidth: 44, minHeight: 44 }}
                >
                  « prev
                </button>

                <span aria-current="page" aria-live="polite">
                  Page {page + 1}
                </span>
              </div>
            )}

            <StoppingPoint
              count={posts.length}
              onMore={showFiveMore}
              forum
            />
          </>
        ) : (
          !error && (
            <div className={styles.pagination}>
              <div>
                <button
                  type="button"
                  data-testid="prev-page"
                  onClick={() => setPage((previous) =>
                    Math.max(0, previous - 1),
                  )}
                  disabled={page === 0 || loading || loadingMore}
                  style={{ minWidth: 44, minHeight: 44 }}
                >
                  « prev
                </button>

                <span aria-current="page" aria-live="polite">
                  Page {page + 1}
                </span>

                <button
                  type="button"
                  data-testid="next-page"
                  onClick={nextPage}
                  disabled={
                    (!hasMore && !hasBufferedPage) ||
                    loading ||
                    loadingMore ||
                    pendingPage !== null
                  }
                  style={{ minWidth: 44, minHeight: 44 }}
                >
                  {loadingMore ? "loading…" : "next »"}
                </button>
              </div>
            </div>
          )
        )}

        <footer className={styles.footer}>agora forum</footer>
      </div>
    </div>
  );
}
