import axios from "axios";
import { API_URL } from "./config";
import { feedModeOf } from "./feedMode";

// What the API tells a banned or suspended account, on everything but its own
// decisions and appeals (backend app/common/constants.py).
export const SUSPENDED_DETAIL = "This account is suspended.";

/**
 * Centralized Axios instance with auth interceptor.
 * Automatically attaches Bearer token from localStorage
 * and redirects to /login on 401 responses, and a suspended account to /standing.
 */
const api = axios.create({
  baseURL: API_URL,
});

api.interceptors.request.use((config) => {
  if (typeof window !== "undefined") {
    const token = localStorage.getItem("token");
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
  (error) => {
    if (
      error.response?.status === 401 &&
      typeof window !== "undefined" &&
      !window.location.pathname.includes("/login")
    ) {
      localStorage.removeItem("token");
      localStorage.removeItem("email_verified");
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
