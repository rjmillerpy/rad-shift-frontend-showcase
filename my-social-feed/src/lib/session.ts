import axios from "axios";
import { API_URL } from "./config";

/**
 * Staying signed in. Access tokens last 15 minutes; a cookie that page
 * scripts can't read (sent only to the API's /auth paths) buys new ones.
 */

// Renew a little early, so a token can't run out on its way to the server.
const RENEW_BEFORE_MS = 30_000;

/** Storage events only reach other tabs; this one tells this tab that the signed-in account changed. */
export const SESSION_ACCOUNT_EVENT = "radshift:session-account";

function announceAccountChange(before: string | null): void {
  if (typeof window === "undefined") return;
  const after = localStorage.getItem("token");
  if ((before && accountOf(before)) !== (after && accountOf(after))) {
    window.dispatchEvent(new Event(SESSION_ACCOUNT_EVENT));
  }
}

export function clearSignIn(): void {
  const before = localStorage.getItem("token");
  localStorage.removeItem("token");
  localStorage.removeItem("email_verified");
  announceAccountChange(before);
}

export function storeSignIn(accessToken: string, emailVerified: boolean): void {
  const before = localStorage.getItem("token");
  localStorage.setItem("token", accessToken);
  localStorage.setItem("email_verified", String(emailVerified));
  announceAccountChange(before);
}

function claimsOf(token: string): { exp?: unknown; sub?: unknown } {
  try {
    const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    return JSON.parse(atob(payload)) as { exp?: unknown; sub?: unknown };
  } catch {
    return {};
  }
}

/** When a token runs out, in ms. 0 if it can't be read, so the server decides. */
export function expiryOf(token: string): number {
  const { exp } = claimsOf(token);
  return typeof exp === "number" ? exp * 1000 : 0;
}

/** Whose token it is: the same before and after a renewal. */
export function accountOf(token: string): string {
  const { sub } = claimsOf(token);
  return typeof sub === "string" ? sub : token;
}

export function needsRenewal(token: string): boolean {
  const expiry = expiryOf(token);
  return expiry !== 0 && expiry - Date.now() <= RENEW_BEFORE_MS;
}

let renewing: Promise<string | null> | null = null;

async function renew(): Promise<string | null> {
  const before = localStorage.getItem("token");
  try {
    const res = await axios.post(`${API_URL}/auth/refresh`, null, { withCredentials: true });
    // Signed out, or in as someone else, while this was on its way: leave that alone.
    if (localStorage.getItem("token") !== before) return localStorage.getItem("token");
    storeSignIn(res.data.access_token, res.data.email_verified);
    return res.data.access_token;
  } catch (error: unknown) {
    // Only the server saying "no" ends a sign-in. Being offline doesn't.
    if (!axios.isAxiosError(error) || error.response?.status !== 401) throw error;
    return null;
  }
}

/** A new token, or null if this sign-in is over. Callers at the same time share one request. */
export function renewToken(): Promise<string | null> {
  renewing ??= renew().finally(() => {
    renewing = null;
  });
  return renewing;
}

/** The stored token, renewed first if it is about to run out. Null when signed out. */
export async function freshToken(): Promise<string | null> {
  const token = localStorage.getItem("token");
  if (!token) return null;
  if (!needsRenewal(token)) return token;
  try {
    // Null: send the old one, so the 401 takes the usual way to the login page.
    return (await renewToken()) ?? token;
  } catch {
    return token;
  }
}
