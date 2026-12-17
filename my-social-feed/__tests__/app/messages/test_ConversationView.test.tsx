/**
 * A conversation, with real encryption (Node's WebCrypto): messages decrypt,
 * device changes warn, a 409 re-encrypts, and a report sends the right key.
 */
import React from "react";
import { webcrypto } from "node:crypto";
import { TextDecoder, TextEncoder } from "node:util";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import ConversationView from "@/app/messages/ConversationView";
import api from "@/lib/api";
import { b64, commitmentOf, encryptMessage, exportPublic, generateDeviceKey, unb64, type MyDevice } from "@/lib/dmCrypto";

Object.defineProperty(globalThis, "crypto", { value: webcrypto, configurable: true });
Object.assign(globalThis, { TextEncoder, TextDecoder });

jest.mock("@/lib/api", () => ({ __esModule: true, default: { get: jest.fn(), post: jest.fn(), delete: jest.fn() } }));
jest.mock("@/hooks/useLiveEvents", () => ({ useLiveEvents: () => {} }));
const mockApi = api as unknown as { get: jest.Mock; post: jest.Mock };

async function device(id: number): Promise<MyDevice & { public_key: string }> {
  const pair = await generateDeviceKey();
  const publicRaw = await exportPublic(pair.publicKey);
  return { id, privateKey: pair.privateKey, publicRaw, public_key: b64(publicRaw) };
}

let me: Awaited<ReturnType<typeof device>>;
let them: Awaited<ReturnType<typeof device>>;
let conversation: Record<string, unknown>;
let messages: Record<string, unknown>[];

function serve() {
  mockApi.get.mockImplementation((url: string) =>
    Promise.resolve(url.endsWith("/messages") ? { data: { messages } } : { data: conversation }),
  );
}

beforeEach(async () => {
  jest.resetAllMocks();
  localStorage.clear();
  me = await device(1);
  them = await device(2);
  conversation = {
    id: 9, me_id: 10, username: "ben", profile_picture_url: null, status: "active", requested_by_me: false,
    last_message_at: 1, unread: 0,
    devices: [{ id: 1, public_key: me.public_key, created_at: 1, mine: true }, { id: 2, public_key: them.public_key, created_at: 1, mine: false }],
  };
  const { body } = await encryptMessage("hey from ben", 9, 20, 2, [me, them]);
  messages = [{ id: 5, sender_id: 20, sender_device_id: 2, ciphertext: body.ciphertext, iv: body.iv, commitment: body.commitment, key: body.keys["1"], created_at: 1 }];
  serve();
});

async function open() {
  await act(async () => {
    render(<ConversationView conversationId={9} device={me} onChanged={() => {}} onLeave={() => {}} />);
  });
}

test("decrypts what was sent to this device", async () => {
  await open();
  expect(await screen.findByText("hey from ben")).toBeInTheDocument();
});

test("a message not encrypted for this device says so", async () => {
  messages[0] = { ...messages[0], key: null };
  await open();
  expect(await screen.findByText("🔒 Can't be read on this device")).toBeInTheDocument();
});

test("warns when their devices changed since last time", async () => {
  localStorage.setItem("dm-known-devices:10:9", "some-older-key");
  await open();
  expect(screen.getByRole("alert")).toHaveTextContent("ben's devices changed");
  fireEvent.click(screen.getByRole("button", { name: "Got it" }));
  expect(localStorage.getItem("dm-known-devices:10:9")).toBe(them.public_key);
});

test("first visit trusts the keys it sees, silently", async () => {
  await open();
  expect(screen.queryByText(/devices changed/)).not.toBeInTheDocument();
  expect(localStorage.getItem("dm-known-devices:10:9")).toBe(them.public_key);
});

test("sends ciphertext only, and re-encrypts once after a 409", async () => {
  await open();
  const conflict = Object.assign(new Error("409"), { isAxiosError: true, response: { status: 409 } });
  mockApi.post.mockRejectedValueOnce(conflict).mockResolvedValueOnce({ data: { id: 6 } });
  fireEvent.change(screen.getByRole("textbox", { name: "Message ben" }), { target: { value: "meet at 9" } });
  fireEvent.click(screen.getByRole("button", { name: "Send" }));
  await waitFor(() => expect(mockApi.post).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(screen.getByRole("textbox", { name: "Message ben" })).toHaveValue(""));
  const sent = mockApi.post.mock.calls[1][1];
  expect(JSON.stringify(sent)).not.toContain("meet at 9");
  expect(Object.keys(sent.keys).sort()).toEqual(["1", "2"]);
});

test("a report sends this message's key, which matches its commitment", async () => {
  await open();
  mockApi.post.mockResolvedValue({ data: { status: "created" } });
  fireEvent.click(await screen.findByRole("button", { name: "Report" }));
  fireEvent.change(screen.getByRole("textbox", { name: "Why are you reporting this message?" }), { target: { value: "spam" } });
  fireEvent.click(screen.getByRole("button", { name: "Send report" }));
  await waitFor(() => expect(mockApi.post).toHaveBeenCalled());
  const [url, body] = mockApi.post.mock.calls[0];
  expect(url).toBe("/dm/messages/5/report");
  expect(b64(await commitmentOf(unb64(body.key)))).toBe(messages[0].commitment);
  expect(await screen.findByRole("status")).toHaveTextContent("Moderators see only that one message");
});

test("an incoming request can be accepted", async () => {
  conversation = { ...conversation, status: "request", requested_by_me: false };
  serve();
  await open();
  mockApi.post.mockResolvedValue({});
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Accept" })); });
  expect(mockApi.post).toHaveBeenCalledWith("/dm/conversations/9/accept");
});

test("the safety code shows 30 digits", async () => {
  await open();
  await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Safety code" })); });
  expect(await screen.findByText(/^(\d{5} ){5}\d{5}/)).toBeInTheDocument();
});
