import api from "./api";
import { API_URL } from "./config";
import { accountOf } from "./session";

const BATCH_SIZE = 50;
const FLUSH_MS = 10_000;

const pending = new Set<number>();
const reported = new Set<number>();
let account: string | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;

function stopWaiting() {
  clearTimeout(timer);
  timer = undefined;
  document.removeEventListener("visibilitychange", onVisibilityChange);
  window.removeEventListener("pagehide", onPageHide);
}

function currentToken() {
  const token = localStorage.getItem("token");
  const reader = token ? accountOf(token) : null;
  if (reader !== account) {
    stopWaiting();
    pending.clear();
    reported.clear();
    account = reader;
  }
  return token;
}

async function flush(keepalive = false) {
  const token = currentToken();
  if (!token || !pending.size) return;

  stopWaiting();
  const post_ids = Array.from(pending);
  pending.clear();
  // Reserve these before awaiting so simultaneous impressions cannot resend them.
  for (const id of post_ids) reported.add(id);

  try {
    if (keepalive) {
      // Start the request synchronously while the page can still send it.
      await fetch(`${API_URL}/posts/seen`, {
        method: "POST",
        keepalive: true,
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ post_ids }),
      });
    } else {
      // Background reporting must never trigger the API client's error redirects.
      const config = { seenAccount: accountOf(token), validateStatus: () => true };
      await api.post("/posts/seen", { post_ids }, config);
    }
  } catch {
    // Best effort. Drop failed batches instead of retrying them on every scroll.
  }
}

function onPageHide() {
  void flush(true);
}

function onVisibilityChange() {
  if (document.visibilityState === "hidden") onPageHide();
}

export function markSeen(id: number) {
  if (typeof window === "undefined" || !currentToken() || reported.has(id)) return;
  pending.add(id);
  if (pending.size >= BATCH_SIZE) {
    void flush();
  } else if (timer === undefined) {
    timer = setTimeout(() => void flush(), FLUSH_MS);
    document.addEventListener("visibilitychange", onVisibilityChange);
    window.addEventListener("pagehide", onPageHide);
  }
}

export function resetSeenPostsForTests() {
  stopWaiting();
  pending.clear();
  reported.clear();
  account = null;
}
