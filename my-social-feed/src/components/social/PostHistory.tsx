"use client";

import { useEffect, useId, useRef, useState } from "react";
import { earlierVersions } from "@/lib/postChanges";
import type { Post } from "@/types/post";
import SocialButton from "./SocialButton";
import PostCover from "./PostCover";
import { Surface } from "@/components/softtouch/Surface";

type Version = Awaited<ReturnType<typeof earlierVersions>>[number];

type Props = {
  post: Post;
};

function Timestamp({ seconds }: { seconds: number }) {
  const date = new Date(seconds * 1000);

  return (
    <time
      dateTime={Number.isNaN(date.getTime()) ? undefined : date.toISOString()}
      suppressHydrationWarning
    >
      {date.toLocaleString()}
    </time>
  );
}

function Versions({ id }: { id: number }) {
  const [versions, setVersions] = useState<Version[] | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    setVersions(null);
    setError("");

    earlierVersions(id).then(
      (result) => {
        if (current) setVersions(result);
      },
      (reason: unknown) => {
        if (current) {
          setError(reason instanceof Error ? reason.message : "Couldn’t load earlier versions.");
        }
      },
    );

    return () => { current = false; };
  }, [id, attempt]);

  if (error) {
    return (
      <div className="rs-stack">
        <p role="alert" className="rs-error">{error}</p>
        <div className="rs-row">
          <SocialButton onClick={() => setAttempt((previous) => previous + 1)}>
            Try again
          </SocialButton>
        </div>
      </div>
    );
  }

  if (versions === null) {
    return <p role="status">Loading earlier versions…</p>;
  }

  if (!versions.length) {
    return <p>No earlier versions available.</p>;
  }

  return (
    <ol className="rs-history-list rs-stack">
      {versions.map((version, index) => (
        <li key={`${version.replaced_at}-${index}`}>
          <div className="rs-small rs-history-time">
            Replaced <Timestamp seconds={version.replaced_at} />
          </div>
          <p className="rs-words keep-case">{version.text}</p>
        </li>
      ))}
    </ol>
  );
}

export default function PostHistory({ post }: Props) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const root = useRef<HTMLDivElement>(null);

  function close() {
    setOpen(false);
    root.current?.querySelector<HTMLButtonElement>("[data-history]")?.focus();
  }

  return (
    <div
      className="rs-history"
      ref={root}
      onKeyDown={(event) => {
        if (open && event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          close();
        }
      }}
    >
      <div className="rs-row rs-history-stamp">
        <Timestamp seconds={post.unix_timestamp} />
        {post.edited_at != null && (
          <SocialButton
            treatment="flat"
            className="rs-quiet rs-edited"
            data-history=""
            aria-expanded={open}
            aria-controls={open ? panelId : undefined}
            onClick={() => setOpen((previous) => !previous)}
          >
            Edited
          </SocialButton>
        )}
      </div>
      {open && post.edited_at != null && (
        <Surface
          surfaceRole="well"
          className="rs-inset rs-history-panel"
          id={panelId}
          role="region"
          aria-label="Earlier versions"
        >
          <div className="rs-row rs-between">
            <strong>Earlier versions</strong>
            <SocialButton treatment="flat" className="rs-quiet" onClick={close}>
              Close
            </SocialButton>
          </div>
          <PostCover warning={post.content_warning}>
            <Versions key={`${post.id}-${post.edited_at}-${post.text}`} id={post.id} />
          </PostCover>
        </Surface>
      )}
    </div>
  );
}
