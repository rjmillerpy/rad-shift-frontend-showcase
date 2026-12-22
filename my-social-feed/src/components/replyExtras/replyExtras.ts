import type { ReplyIntent, ReplySource } from "@/types/post";

export const MAX_SOURCE_URL_LENGTH = 2048;
export const MAX_SOURCE_QUOTE_LENGTH = 280;

export type ReplyExtrasValue = {
  intent?: ReplyIntent;
  source?: ReplySource;
};

export function parseSourceUrl(value: string): URL | null {
  const trimmed = value.trim();

  if (
    !trimmed ||
    trimmed.length > MAX_SOURCE_URL_LENGTH ||
    !/^https?:\/\//i.test(trimmed)
  ) {
    return null;
  }

  try {
    const url = new URL(trimmed);

    if (
      (url.protocol !== "http:" && url.protocol !== "https:") ||
      !url.hostname
    ) {
      return null;
    }

    return url;
  } catch {
    return null;
  }
}

export function appendReplyExtras(
  body: FormData | URLSearchParams,
  extras: ReplyExtrasValue,
): void {
  if (extras.intent) {
    body.set("reply_intent", extras.intent);
  }

  if (extras.source?.kind === "link") {
    body.set("source_url", extras.source.url);
  } else if (extras.source?.kind === "quote") {
    body.set("source_quote", extras.source.text);
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export function replyErrorMessage(
  cause: unknown,
  fallback = "couldn’t post your reply. your text is still here.",
): string {
  if (!isRecord(cause)) return fallback;

  const response = cause.response;
  if (!isRecord(response) || !isRecord(response.data)) return fallback;

  const detail = response.data.detail;

  if (typeof detail === "string" && detail.trim()) {
    return detail;
  }

  if (Array.isArray(detail)) {
    const messages = detail
      .map((item: unknown) => {
        if (typeof item === "string") return item;
        if (isRecord(item) && typeof item.msg === "string") return item.msg;
        return "";
      })
      .filter((message) => message.trim());

    if (messages.length) return messages.join(" ");
  }

  return fallback;
}
