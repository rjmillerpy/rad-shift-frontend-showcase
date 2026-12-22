"use client";

import { useId, type ReactNode } from "react";
import { Icon } from "@/components/softtouch/Icon";
import type { Chat } from "@/types/group";
import ClubPost from "./ClubPost";
import styles from "./club.module.css";

type Props = {
  chat: Chat;
  postId: number;
  about: boolean;
  onToggleAbout: () => void;
  children: ReactNode;
};

function BookMark() {
  return (
    <span className={styles.mark} aria-hidden="true">
      <svg width="26" height="26" viewBox="0 0 24 24" fill="none"
        stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round">
        <path d="M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15" />
        <path d="M5 9q2-.5 4 1m6 0q2-1.5 4-1M5 13q2-.5 4 1m6 0q2-1.5 4-1" />
      </svg>
    </span>
  );
}

export default function ClubRoom({
  chat, postId, about, onToggleAbout, children,
}: Readonly<Props>) {
  const threadId = useId();
  const count = chat.members.length;
  const label = about ? "back to the thread" : "who's here";

  return (
    <section className={styles.sheet}>
      <header className={styles.header}>
        <BookMark />
        <div className={styles.heading}>
          <h1>reading together</h1>
          <p className={styles.muted}>{count === 1 ? "just you" : `${count} people`} · just this club</p>
        </div>
        <button type="button" className={styles.button} aria-label={label}
          aria-expanded={about} onClick={onToggleAbout}>
          <Icon name="people" />
          <span className={styles.buttonLabel}>{label}</span>
        </button>
      </header>
      <div className={styles.columns}>
        <ClubPost key={postId} postId={postId} members={chat.members} threadId={about ? undefined : threadId} />
        <section className={styles.tile} aria-label={about ? "club details" : "the thread"}>
          {!about && <h2 id={threadId} tabIndex={-1}>the thread</h2>}
          {children}
          {!about && <p className={styles.muted}>replies are visible to the club.</p>}
        </section>
      </div>
    </section>
  );
}
