/**
 * One live connection to the API (/realtime/ws), shared by every listener.
 *
 * The token is sent as the first message, never in the URL. Events are
 * hints ("you have a new DM in conversation 4"); listeners fetch the rest.
 * Reconnects with a growing pause; closes when nobody is listening.
 */
import { API_URL } from "@/lib/config";
import { freshToken } from "@/lib/session";

export type LiveEvent = { type: string; [key: string]: unknown };
type Listener = (event: LiveEvent) => void;

const PING_MS = 25_000;
const MAX_BACKOFF_MS = 30_000;

const listeners = new Set<Listener>();
let socket: WebSocket | null = null;
let attempts = 0;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let pingTimer: ReturnType<typeof setInterval> | undefined;

export function socketUrl(base: string = API_URL): string {
  return `${base.replace(/^http/, "ws").replace(/\/$/, "")}/realtime/ws`;
}

function stopTimers(): void {
  clearTimeout(retryTimer);
  clearInterval(pingTimer);
}

function connect(): void {
  if (socket || typeof window === "undefined" || typeof WebSocket === "undefined") return;
  if (!localStorage.getItem("token")) return;
  const ws = new WebSocket(socketUrl());
  socket = ws;
  ws.onopen = async () => {
    // The server closes the socket when its token runs out, so a reconnect often needs a new one.
    const token = await freshToken();
    if (ws.readyState !== WebSocket.OPEN) return;
    ws.send(JSON.stringify({ type: "auth", token }));
    pingTimer = setInterval(() => ws.readyState === WebSocket.OPEN && ws.send('{"type":"ping"}'), PING_MS);
  };
  ws.onmessage = (message) => {
    let event: LiveEvent;
    try {
      event = JSON.parse(String(message.data)) as LiveEvent;
    } catch {
      return;
    }
    if (event.type === "ready") {
      attempts = 0;
      return;
    }
    if (event.type === "pong") return;
    for (const listener of listeners) listener(event);
  };
  ws.onclose = () => {
    stopTimers();
    if (socket === ws) socket = null;
    if (!listeners.size) return;
    const wait = Math.min(MAX_BACKOFF_MS, 1000 * 2 ** attempts);
    attempts += 1;
    retryTimer = setTimeout(connect, wait);
  };
}

/** Hear live events until the returned function is called. */
export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  connect();
  return () => {
    listeners.delete(listener);
    if (!listeners.size) {
      stopTimers();
      socket?.close();
      socket = null;
    }
  };
}
