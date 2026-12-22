"use client";

import { proxyIfNeeded } from "@/lib/utils";
import { getBadgeLetter, getLinkCardTheme } from "@/lib/linkCardThemes";
import type { PostLinkCard, PostSourceMetadata } from "@/types/post";
import { Surface } from "@/components/softtouch/Surface";
import { Icon } from "@/components/softtouch/Icon";

type Props = {
  linkCard: PostLinkCard;
  source?: PostSourceMetadata;
  bodyText?: string;
};

const MAX_TITLE_CHARS = 140;
const TITLE_OVERLAP_CHECK_CHARS = 60;
const TITLE_OVERLAP_MIN_CHARS = 20;

function truncateTitle(title: string) {
  return title.length <= MAX_TITLE_CHARS
    ? title
    : `${title.slice(0, MAX_TITLE_CHARS).trimEnd()}…`;
}

function isTitleRedundantWithBody(title: string, body: string) {
  const start = (text: string) =>
    text.slice(0, TITLE_OVERLAP_CHECK_CHARS).trim().toLowerCase();

  const titleStart = start(title);
  return titleStart.length >= TITLE_OVERLAP_MIN_CHARS && titleStart === start(body);
}

export default function LinkCard({ linkCard, source, bodyText }: Props) {
  if (!linkCard?.url) return null;

  const theme = getLinkCardTheme(source, linkCard);
  const badge = getBadgeLetter(theme, linkCard, source);
  const sourceName = source?.name || theme.displayName;
  const title = linkCard.title?.trim();
  const image = linkCard.image?.trim();
  const showVideoMark = Boolean(linkCard.is_video && image);
  const hostname = linkCard.hostname?.trim();
  const description = bodyText?.trim();
  const cta = theme.id === "generic" ? "Open ↗" : `Open on ${theme.displayName} ↗`;

  return (
    <a
      className="rs-link-card"
      href={linkCard.url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(event) => event.stopPropagation()}
    >
      <Surface surfaceRole="well" className="rs-inset">
        {(sourceName || showVideoMark) && (
          <div className="rs-attribution">
            {sourceName && <span aria-hidden="true">{badge}</span>}
            {sourceName && <span className="keep-case">{sourceName}</span>}
            {showVideoMark && (
              <span role="img" aria-label="Video"><Icon name="play" /></span>
            )}
          </div>
        )}

        {title && !(description && isTitleRedundantWithBody(title, description)) && (
          <p className="rs-preview-title keep-case">{truncateTitle(title)}</p>
        )}

        {description && <p className="rs-words keep-case">{description}</p>}

        {image && (
          <img
            className="rs-media"
            src={proxyIfNeeded(image)}
            alt={title || hostname || "Link preview"}
            crossOrigin="anonymous"
            width={800}
            height={450}
          />
        )}

        <div className="rs-row rs-between rs-small">
          <span className="keep-case">{hostname || ""}</span>
          <span className="rs-cta">{cta}</span>
        </div>
      </Surface>
    </a>
  );
}
