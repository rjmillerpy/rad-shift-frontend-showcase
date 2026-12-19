/** The shared live socket: signs in by message, hands out events, reconnects, closes when unused. */

class FakeSocket {
  static OPEN = 1;
  static all: FakeSocket[] = [];
  readyState = 0;
  sent: string[] = [];
  onopen: (() => void) | null = null;
  onmessage: ((m: { data: string }) => void) | null = null;
  onclose: (() => void) | null = null;
  closed = false;
  constructor(public url: string) {
    FakeSocket.all.push(this);
  }
  send(text: string) {
    this.sent.push(text);
  }
  close() {
    this.closed = true;
    this.onclose?.();
  }
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
  receive(event: object) {
    this.onmessage?.({ data: JSON.stringify(event) });
  }
}

beforeEach(() => {
  jest.resetModules();
  jest.useFakeTimers();
  FakeSocket.all = [];
  (globalThis as unknown as { WebSocket: unknown }).WebSocket = FakeSocket;
  localStorage.setItem("token", "tok");
});

afterEach(() => {
  jest.useRealTimers();
  localStorage.clear();
});

async function load() {
  return import("@/lib/realtime");
}

test("socketUrl swaps http for ws", async () => {
  const { socketUrl } = await load();
  expect(socketUrl("http://localhost:5000")).toBe("ws://localhost:5000/realtime/ws");
  expect(socketUrl("https://api.example/")).toBe("wss://api.example/realtime/ws");
});

test("sends the token as the first message, never in the URL", async () => {
  const { subscribe } = await load();
  subscribe(() => {});
  const [ws] = FakeSocket.all;
  expect(ws.url).not.toContain("tok");
  ws.open();
  await Promise.resolve();
  await Promise.resolve();
  expect(JSON.parse(ws.sent[0])).toEqual({ type: "auth", token: "tok" });
});

test("one socket for every listener; ready and pong aren't passed on", async () => {
  const { subscribe } = await load();
  const a = jest.fn();
  const b = jest.fn();
  subscribe(a);
  subscribe(b);
  expect(FakeSocket.all).toHaveLength(1);
  const [ws] = FakeSocket.all;
  ws.open();
  ws.receive({ type: "ready" });
  ws.receive({ type: "pong" });
  ws.receive({ type: "dm", conversation_id: 3 });
  expect(a).toHaveBeenCalledTimes(1);
  expect(b).toHaveBeenCalledWith({ type: "dm", conversation_id: 3 });
});

test("reconnects after a drop with a growing pause", async () => {
  const { subscribe } = await load();
  subscribe(() => {});
  FakeSocket.all[0].onclose?.();
  jest.advanceTimersByTime(999);
  expect(FakeSocket.all).toHaveLength(1);
  jest.advanceTimersByTime(1);
  expect(FakeSocket.all).toHaveLength(2);
  FakeSocket.all[1].onclose?.();
  jest.advanceTimersByTime(1999);
  expect(FakeSocket.all).toHaveLength(2);
  jest.advanceTimersByTime(1);
  expect(FakeSocket.all).toHaveLength(3);
});

test("closes when the last listener leaves, and doesn't reconnect", async () => {
  const { subscribe } = await load();
  const stop = subscribe(() => {});
  stop();
  expect(FakeSocket.all[0].closed).toBe(true);
  jest.advanceTimersByTime(60_000);
  expect(FakeSocket.all).toHaveLength(1);
});

test("no token, no socket", async () => {
  localStorage.removeItem("token");
  const { subscribe } = await load();
  subscribe(() => {});
  expect(FakeSocket.all).toHaveLength(0);
});
