import {
  REPLY_INTENT_LABELS,
  type ReplyIntent,
  type ReplySource,
} from "@/types/post";
import { parseSourceUrl } from "./replyExtras";
import styles from "./ReplyExtras.module.css";

type ReplyIntentTextProps = {
  intent?: ReplyIntent | null;
};

export function ReplyIntentText({
  intent,
}: Readonly<ReplyIntentTextProps>) {
  if (
    !intent ||
    !Object.prototype.hasOwnProperty.call(REPLY_INTENT_LABELS, intent)
  ) {
    return null;
  }

  return (
    <span className={styles.intent}>
      <span aria-hidden="true">· </span>
      {REPLY_INTENT_LABELS[intent]}
    </span>
  );
}

type ReplySourceCardProps = {
  source?: ReplySource | null;
  parentUsername?: string;
  preview?: boolean;
};

function trimUrl(url: string): string {
  const characters = Array.from(url);

  if (characters.length <= 96) return url;

  return [
    characters.slice(0, 60).join(""),
    "…",
    characters.slice(-32).join(""),
  ].join("");
}

export default function ReplySourceCard({
  source,
  parentUsername,
  preview = false,
}: Readonly<ReplySourceCardProps>) {
  if (!source) return null;

  if (source.kind === "quote") {
    if (!source.text?.trim()) return null;

    return (
      <div
        className={`${styles.source} ${styles.quote} ${
          preview ? styles.preview : ""
        }`}
      >
        <span className={styles.muted}>
          {parentUsername && (
            <>
              <span className="keep-case">{parentUsername}</span>
              {" · "}
            </>
          )}
          from the post
        </span>
        <blockquote className="keep-case">
          “{source.text}”
        </blockquote>
      </div>
    );
  }

  if (source.kind !== "link" || typeof source.url !== "string") {
    return null;
  }

  const parsed = parseSourceUrl(source.url);
  if (!parsed) return null;

  const domain = source.domain?.trim() || parsed.hostname;

  const content = (
    <>
      <strong className="keep-case">{domain}</strong>
      <span
        className={`${styles.muted} keep-case`}
        title={source.url}
      >
        {trimUrl(source.url)}
      </span>
    </>
  );

  if (preview) {
    return (
      <div className={`${styles.source} ${styles.preview}`}>
        {content}
      </div>
    );
  }

  return (
    <a
      className={styles.source}
      href={source.url}
      target="_blank"
      rel="noopener noreferrer nofollow ugc"
    >
      {content}
    </a>
  );
}
