import axios, { type InternalAxiosRequestConfig } from "axios";
import { API_URL } from "./config";
import { feedModeOf } from "./feedMode";
import { accountOf, clearSignIn, freshToken, renewToken } from "./session";

// What the API tells a banned or suspended account, on everything but its own
// decisions and appeals (backend app/common/constants.py).
export const SUSPENDED_DETAIL = "This account is suspended.";

type RetriableConfig = InternalAxiosRequestConfig & { retried?: boolean };

/**
 * Centralized Axios instance with auth interceptor.
 * Attaches the access token, renewing it when it's about to run out: pages that
 * also work signed out would otherwise quietly answer as if to a visitor.
 * A 401 gets one new token and one more try, then goes to /login. A suspended
 * account goes to /standing.
 */
const api = axios.create({
  baseURL: API_URL,
});

api.interceptors.request.use(async (config) => {
  // Without this the browser neither keeps the sign-in cookie nor sends it back.
  if (config.url?.startsWith("/auth/")) config.withCredentials = true;
  if (typeof window !== "undefined") {
    const token = await freshToken();
    // A queued impression must never follow a reader across an account switch.
    const { seenAccount } = config as InternalAxiosRequestConfig & { seenAccount?: string };
    if (seenAccount !== undefined && (!token || accountOf(token) !== seenAccount)) {
      throw new axios.CanceledError();
    }
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    // Which feed mode the reader is in, so engagements are counted per mode.
    const mode = feedModeOf(window.location.pathname);
    if (mode) {
      config.headers["X-Feed-Mode"] = mode;
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (
      error.response?.status === 401 &&
      typeof window !== "undefined" &&
      !window.location.pathname.includes("/login")
    ) {
      const config = error.config as RetriableConfig | undefined;
      if (config && !config.retried && config.headers?.Authorization) {
        // Being offline rejects here: keep the sign-in and report the first error.
        const token = await renewToken().catch(() => undefined);
        if (token === undefined) return Promise.reject(error);
        if (token) return api.request({ ...config, retried: true } as RetriableConfig);
      }
      clearSignIn();
      window.location.href = "/login";
    }
    if (
      error.response?.status === 403 &&
      error.response.data?.detail === SUSPENDED_DETAIL &&
      typeof window !== "undefined" &&
      window.location.pathname !== "/standing"
    ) {
      window.location.href = "/standing"; // what happened, why, and how to appeal
    }
    return Promise.reject(error);
  }
);

export default api;
