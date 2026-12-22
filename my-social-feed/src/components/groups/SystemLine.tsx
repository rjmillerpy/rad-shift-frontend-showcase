import type { ReactNode } from "react";

function escape(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * A chat's own line ("ann renamed the chat to Book Club") arrives from the
 * server as one string. The site's words follow the lower-case UI; the names
 * in it that this page knows (the chat's members and its current name) keep
 * their case. Names it doesn't know (someone who has left, an old chat name)
 * follow the line.
 */
export function systemLine(text: string, names: readonly string[]): ReactNode {
  const known = [...new Set(names.filter(Boolean))].sort((a, b) => b.length - a.length);
  if (known.length === 0) return text;
  // nosemgrep: javascript.lang.security.audit.detect-non-literal-regexp.detect-non-literal-regexp - every name is escaped above
  const pattern = new RegExp(`(?<![\\w@])(${known.map(escape).join("|")})(?![\\w])`, "g");
  const parts = text.split(pattern);
  if (parts.length === 1) return text;
  return parts.map((part, index) => (index % 2 === 1 ? <span key={index} className="keep-case">{part}</span> : part));
}
