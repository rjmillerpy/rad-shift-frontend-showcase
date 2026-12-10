/**
 * The server's reason for refusing a request, as text a person can read:
 * a plain `detail` string, or the messages of a 422's validation errors.
 */
type ValidationIssue = { msg?: unknown };

const VALUE_ERROR_PREFIX = /^Value error, /;

export function errorDetail(error: unknown, fallback: string): string {
  const detail = (error as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  if (typeof detail === "string" && detail) return detail;
  if (Array.isArray(detail)) {
    const messages = detail
      .map((issue: ValidationIssue) => (typeof issue?.msg === "string" ? issue.msg.replace(VALUE_ERROR_PREFIX, "") : ""))
      .filter(Boolean);
    if (messages.length > 0) return messages.join(". ");
  }
  return fallback;
}
