"use client";

import { motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { trackMoment } from "@/lib/readingMoments";
import { useReadingSettings } from "@/hooks/useReadingSettings";
import styles from "./reading.module.css";

const OPTIONS = [15, 20, 30, 0] as const;

export function ReadingViewSwitch() {
  const { readingView, setReadingView, loaded } = useReadingSettings();

  return (
    <button
      type="button"
      role="switch"
      aria-label="reading view"
      aria-checked={readingView}
      disabled={!loaded}
      className={styles.switchButton}
      onClick={() => setReadingView(!readingView)}
    >
      <span className={styles.track} aria-hidden="true" />
      <span>
        reading view
        <span aria-hidden="true">
          {readingView ? " · on" : " · off"}
        </span>
      </span>
    </button>
  );
}

export function TuneLink() {
  return (
    <Link href="/settings/algo" className={styles.tune}>
      tune
    </Link>
  );
}

export function FeedSettings() {
  const { stopAfter, setStopAfter, loaded } = useReadingSettings();

  return (
    <section
      className={styles.settings}
      aria-labelledby="reading-feed-heading"
    >
      <h2 id="reading-feed-heading">feed</h2>

      <div className={styles.settingsRow}>
        <div>
          <h3>posts per set</h3>
          <p>when should we ask again?</p>
        </div>

        <div
          className={styles.options}
          role="group"
          aria-label="posts per set"
        >
          {OPTIONS.map((value) => (
            <button
              type="button"
              key={value}
              className={styles.option}
              aria-pressed={stopAfter === value}
              disabled={!loaded}
              onClick={() => setStopAfter(value)}
            >
              {value === 0 ? "no limit" : value}
              {stopAfter === value && (
                <span aria-hidden="true"> ✓</span>
              )}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.settingsSwitch}>
        <ReadingViewSwitch />
      </div>
    </section>
  );
}

interface StoppingPointProps {
  count: number;
  onMore: () => void;
  forum?: boolean;
}

export function StoppingPoint({
  count,
  onMore,
  forum = false,
}: StoppingPointProps) {
  const router = useRouter();
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    trackMoment("stop_reached");
  }, []);

  return (
    <motion.section
      initial={reducedMotion ? false : { opacity: 0, y: 5 }}
      animate={reducedMotion ? undefined : { opacity: 1, y: 0 }}
      transition={{ duration: 0.23, ease: "easeOut" }}
      className={`${styles.pause} ${forum ? styles.forumPause : ""}`}
      role="status"
      aria-live="polite"
      aria-atomic="true"
    >
      <div className={styles.pauseCopy}>
        <h2>ok that&apos;s {count}</h2>
        <p>ur call</p>
      </div>

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.equal}
          onClick={() => {
            trackMoment("stop_more");
            onMore();
          }}
        >
          5 more
        </button>

        <button
          type="button"
          className={styles.equal}
          onClick={() => {
            trackMoment("stop_left");
            router.push("/");
          }}
        >
          leave
        </button>

        <Link
          href="/"
          className={styles.plain}
          onClick={() => trackMoment("stop_left")}
        >
          switch modes
        </Link>
      </div>
    </motion.section>
  );
}
