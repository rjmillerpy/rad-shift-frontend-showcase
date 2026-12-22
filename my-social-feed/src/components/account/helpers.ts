import axios from "axios";

export const NETWORK_ERROR =
  "Cannot reach the server. Check that the backend is running.";

export function accountError(
  error: unknown,
  fallback: string,
  networkMessage = NETWORK_ERROR,
): string {
  if (!axios.isAxiosError(error)) return fallback;
  if (!error.response) return networkMessage;

  const detail: unknown = error.response.data?.detail;
  if (typeof detail === "string" && detail.trim()) return detail;

  if (error.response.status === 422 || Array.isArray(detail)) {
    return "Check the information you entered and try again.";
  }

  return fallback;
}

export function safeRedirect(value: string | null): string | null {
  if (!value || !value.startsWith("/") || /^\/[\\/]/.test(value)) return null;

  // URL parsers discard certain control characters before resolving a path.
  if (Array.from(value).some((character) => character.charCodeAt(0) < 32)) {
    return null;
  }

  return value;
}

export function withRedirect(path: string, redirect: string | null): string {
  return redirect ? `${path}?redirect=${encodeURIComponent(redirect)}` : path;
}

export const SIGNUP_MESSAGE =
  "Signup successful! Please check your email to verify your account, then login.";

export const RESET_MESSAGE =
  "Your password has been reset. You’ve been signed out on every device. Log in with your new password.";

const NOTICE_KEY = "radshift_login_notice";
const WELCOME_KEY = "radshift_deletion_cancelled";

export const WELCOME_MESSAGE =
  "Welcome back. Your account won't be deleted.";

export function deletionNotice(value: string | null): string {
  if (!value || !/^\d+$/.test(value)) return "";

  const seconds = Number(value);
  if (!Number.isSafeInteger(seconds) || seconds <= 0) return "";

  const date = new Date(seconds * 1000);
  if (Number.isNaN(date.getTime())) return "";

  const written = date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return `Your account will be deleted on ${written}. Sign in before then to keep it.`;
}

export function saveWelcomeNotice(cancelled: boolean): void {
  try {
    if (cancelled) sessionStorage.setItem(WELCOME_KEY, "1");
    else sessionStorage.removeItem(WELCOME_KEY);
  } catch {
    // Storage restrictions must not prevent sign-in.
  }
}

export function takeWelcomeNotice(): string {
  try {
    const pending = sessionStorage.getItem(WELCOME_KEY);
    sessionStorage.removeItem(WELCOME_KEY);
    return pending === "1" ? WELCOME_MESSAGE : "";
  } catch {
    return "";
  }
}

export function saveLoginNotice(notice: "signup" | "reset"): void {
  try {
    sessionStorage.setItem(NOTICE_KEY, notice);
  } catch {
    // The originating page also displays the notice when storage is unavailable.
  }
}

export function takeLoginNotice(): string {
  try {
    const notice = sessionStorage.getItem(NOTICE_KEY);
    sessionStorage.removeItem(NOTICE_KEY);
    if (notice === "signup") return SIGNUP_MESSAGE;
    if (notice === "reset") return RESET_MESSAGE;
  } catch {
    return "";
  }
  return "";
}
