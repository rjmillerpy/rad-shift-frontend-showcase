"use client";

import { useEffect, useId, useRef, useState } from "react";
import api from "@/lib/api";
import type { Member } from "@/types/group";
import styles from "./club.module.css";

const MS_PER_SECOND = 1000;
const INITIAL_LENGTH = 2;
const DATE_FORMAT = new Intl.DateTimeFormat("en", { month: "short", day: "numeric" });

type ReadingPost = {
  id: number;
  username: string;
  text: string;
  unix_timestamp: number;
};

type Props = {
  postId: number;
  members: Member[];
  threadId?: string;
};

function usePost(postId: number) {
  const [post, setPost] = useState<ReadingPost | null>();
  useEffect(() => {
    let active = true;
    api.get<{ post: ReadingPost | null }>(`/posts/${postId}`)
      .then(({ data }) => { if (active) setPost(data.post ?? null); })
      .catch(() => { if (active) setPost(null); });
    return () => { active = false; };
  }, [postId]);
  return post && post.id !== postId ? undefined : post;
}

function Initials({ name }: Readonly<{ name: string }>) {
  return (
    <span className={styles.avatar} title={name} aria-hidden="true">
      {Array.from(name).slice(0, INITIAL_LENGTH).join("")}
    </span>
  );
}

function Reader({ post }: Readonly<{ post: ReadingPost }>) {
  const [expanded, setExpanded] = useState(false);
  const [clipped, setClipped] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const bodyId = useId();
  const date = new Date(post.unix_timestamp * MS_PER_SECOND);

  useEffect(() => {
    const node = body.current;
    if (!node || expanded) return;
    const measure = () => setClipped(node.scrollHeight > node.clientHeight);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [expanded, post.text]);

  return (
    <>
      <div className={styles.byline}>
        <Initials name={post.username} />
        <div>
          <strong className="keep-case">{post.username}</strong>
          <time className={styles.muted} dateTime={date.toISOString()}>{DATE_FORMAT.format(date)}</time>
        </div>
      </div>
      <div ref={body} id={bodyId} className={`keep-case ${styles.reader} ${expanded ? "" : styles.clamped}`}>
        {post.text}
      </div>
      {(clipped || expanded) && (
        <button type="button" className={styles.button} aria-expanded={expanded}
          aria-controls={bodyId} onClick={() => setExpanded((open) => !open)}>
          {expanded ? "show less" : "keep reading"} <span aria-hidden="true">{expanded ? "↑" : "→"}</span>
        </button>
      )}
    </>
  );
}

export default function ClubPost({ postId, members, threadId }: Readonly<Props>) {
  const post = usePost(postId);
  return (
    <article className={styles.tile}>
      {post === undefined && <p role="status">loading…</p>}
      {post === null && <p role="status">this post isn’t available.</p>}
      {post && <Reader post={post} />}
      <div className={styles.footer}>
        {members.length > 1 && (
          <div className={styles.faces}>
            {members.map(({ username }) => <Initials key={username} name={username} />)}
          </div>
        )}
        {threadId && <a className={`${styles.button} ${styles.jump}`} href={`#${threadId}`}>go to the thread <span aria-hidden="true">↓</span></a>}
        <p className={styles.muted}>read whenever. the thread stays here.</p>
      </div>
    </article>
  );
}
