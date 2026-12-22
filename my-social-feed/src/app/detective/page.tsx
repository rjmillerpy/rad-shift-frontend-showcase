"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import ModeShell, { type ModeTheme } from "@/components/feedMode/ModeShell";
import SafePost from "@/components/feedMode/SafePost";
import { AI_TAG, isAiLabelled } from "@/components/feedMode/postSafety";
import { localDay } from "@/components/feedMode/seeded";
import { useFeed, type FeedTab } from "@/hooks/useFeed";
import { usePostInteractions } from "@/hooks/usePostInteractions";
import type { Post } from "@/types/post";
import { CASE_FEED_SIZE } from "./caseFile";
import { accuse, todaysCase, verdictLine, type CaseState } from "./caseStore";
import styles from "./detective.module.css";

const THEME: ModeTheme = {
  background: "#1d1a16",
  text: "#e8e0cc",
  muted: "#c3b99f",
  border: "#4a4236",
  activeBackground: "#e8e0cc",
  activeText: "#1d1a16",
  font: "'Courier New', monospace",
};

function Statement({ post }: { post: Post }) {
  const [expanded, setExpanded] = useState(false);
  const long = post.text.length > 125 || post.text.split("\n").length > 3;

  return (
    <div className={styles.statement}>
      {(isAiLabelled(post) || post.automated) && (
        <div className={styles.labels}>
          {isAiLabelled(post) && <span className="keep-case">[{AI_TAG}]</span>}
          {post.automated && <span>[automated]</span>}
        </div>
      )}

      <blockquote data-expanded={expanded || !long}>
        {post.text ? <span className="keep-case">{post.text}</span> : "media post"}
      </blockquote>

      <div className={styles.statementLinks}>
        {long && (
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((value) => !value)}
          >
            {expanded ? "show less" : "read more"}
          </button>
        )}

        <Link href={`/post/${post.id}`}>open post</Link>
      </div>
    </div>
  );
}

function Evidence({ post }: { post: Post }) {
  const [expanded, setExpanded] = useState(false);
  const long = post.text.length > 220 || post.text.split("\n").length > 5;

  return (
    <>
      <p
        data-testid="evidence"
        className={styles.evidence}
        data-expanded={expanded || !long}
      >
        {post.text ? <span className="keep-case">{post.text}</span> : "media post"}
      </p>

      {long && (
        <button
          type="button"
          className={styles.expand}
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
        >
          {expanded ? "show less" : "read more"}
        </button>
      )}
    </>
  );
}

export default function DetectivePage() {
  const [tab, setTab] = useState<FeedTab>("algo");
  const feed = useFeed(tab, CASE_FEED_SIZE);
  const interactions = usePostInteractions(feed.setPosts);
  const today = useMemo(() => localDay(new Date()), []);
  const [state, setState] = useState<CaseState | null | undefined>(undefined);

  useEffect(() => {
    if (feed.posts.length > 0) setState(todaysCase(feed.posts, today));
  }, [feed.posts, today]);

  const theCase = state?.case;
  const solved = state?.solved ?? false;
  const cleared = useMemo(() => new Set(state?.cleared ?? []), [state]);

  const name = (suspect: string) => {
    if (state) setState(accuse(state, suspect));
  };

  return (
    <ModeShell
      title="detective"
      theme={THEME}
      tab={tab}
      onTabChange={setTab}
      feed={feed}
      settingsPath="/settings/algo"
      loadingText="dusting for prints…"
      emptyText="no cases open."
      hideLoadMore
      maxWidth={1040}
      subtitle={
        <p className={styles.subtitle}>
          compare the statements and work out who wrote the post.
        </p>
      }
    >
      {state === undefined ? null : !theCase || !state ? (
        <p data-testid="no-case" className={styles.empty}>
          too quiet for a case today. it takes three people posting. check back later.
        </p>
      ) : (
        <div data-testid="case-file" className={styles.file}>
          <section
            data-post-surface="paper"
            aria-label="the evidence"
            className={styles.dossier}
          >
            <div className={styles.caseNumber}>case no. {theCase.number}</div>
            <h2>{theCase.title.toLowerCase()}</h2>

            <SafePost
              post={theCase.mystery}
              index={0}
              interactions={interactions}
              variant="standard"
              hideActions={!solved}
              coverBackground="#e3d8bc"
            >
              <Evidence key={theCase.mystery.id} post={theCase.mystery} />
            </SafePost>

            <div className={styles.verdict}>
              <p role="status">
                {solved ? (
                  <>
                    case closed: it was{" "}
                    <Link className="keep-case" href={`/profile/${theCase.culprit}`}>
                      @{theCase.culprit}
                    </Link>.
                  </>
                ) : (
                  <span className="keep-case">{verdictLine(state)}</span>
                )}
              </p>

              {!solved && (
                <Link href={`/post/${theCase.mystery.id}`} className={styles.report}>
                  open post to report
                </Link>
              )}
            </div>
          </section>

          <div className={styles.suspects}>
            {theCase.suspects.map((suspect, index) => {
              const statements = theCase.statements[suspect] ?? [];
              const innocent = cleared.has(suspect);
              const culprit = solved && suspect === theCase.culprit;

              return (
                <section
                  key={suspect}
                  data-post-surface="paper"
                  data-testid={`suspect-${suspect}`}
                  aria-label={`suspect @${suspect}`}
                  className={styles.suspect}
                  data-cleared={innocent}
                  data-culprit={culprit}
                >
                  <div className={styles.suspectHead}>
                    <span className={styles.number}>
                      {String(index + 1).padStart(2, "0")}
                    </span>

                    <h3 className="keep-case">@{suspect}</h3>

                    {(innocent || culprit) && (
                      <strong className={styles.result}>
                        {culprit ? "author" : "cleared"}
                      </strong>
                    )}
                  </div>

                  <div className={styles.statements}>
                    <div className={styles.caption}>statements on file:</div>
                    {!statements.length ? (
                      <p className={styles.silent}>refused to comment.</p>
                    ) : statements.map((post) => (
                      <Statement key={post.id} post={post} />
                    ))}
                  </div>

                  <button
                    type="button"
                    className={styles.accuse}
                    onClick={() => name(suspect)}
                    disabled={solved || innocent}
                  >
                    accuse <span className="keep-case">@{suspect}</span>
                  </button>
                </section>
              );
            })}
          </div>
        </div>
      )}
    </ModeShell>
  );
}
