/**
 * @jest-environment node
 */
import { writeFileSync } from "node:fs";
import {
  b64,
  byCodeUnit,
  decryptMessage,
  encryptMessage,
  exportPublic,
  generateDeviceKey,
  makeBackup,
  messageKey,
  openBackup,
  safetyCode,
  unb64,
  type EncryptedMessage,
  type MyDevice,
} from "@/lib/dmCrypto";
import vector from "./dmVector.json";

async function device(id: number): Promise<MyDevice & { public_key: string }> {
  const pair = await generateDeviceKey();
  const publicRaw = await exportPublic(pair.publicKey);
  return { id, privateKey: pair.privateKey, publicRaw, public_key: b64(publicRaw) };
}

function received(body: Awaited<ReturnType<typeof encryptMessage>>["body"], senderId: number, deviceId: number): EncryptedMessage {
  return { id: 1, sender_id: senderId, ciphertext: body.ciphertext, iv: body.iv, commitment: body.commitment, key: body.keys[String(deviceId)] };
}

describe("dmCrypto", () => {
  it("decrypts a message the Python reference encrypted", async () => {
    const privateKey = await crypto.subtle.importKey(
      "pkcs8",
      unb64(vector.private_pkcs8).slice().buffer as ArrayBuffer,
      { name: "ECDH", namedCurve: "P-256" },
      false,
      ["deriveBits"],
    );
    const me = { id: vector.device_id, privateKey, publicRaw: unb64(vector.public_key) };
    expect(await decryptMessage(vector.message, vector.conversation_id, me)).toBe(vector.text);
  });

  it("round-trips to every device, including the sender's own", async () => {
    const ann = await device(1);
    const ben = await device(2);
    const { body } = await encryptMessage("see you at 9 🌊", 5, 10, ann.id, [ann, ben]);
    expect(Object.keys(body.keys).sort()).toEqual(["1", "2"]);
    expect(await decryptMessage(received(body, 10, 2), 5, ben)).toBe("see you at 9 🌊");
    expect(await decryptMessage(received(body, 10, 1), 5, ann)).toBe("see you at 9 🌊");
  });

  it("refuses a message moved to another conversation or sender", async () => {
    const ben = await device(2);
    const { body } = await encryptMessage("hi", 5, 10, 1, [ben]);
    await expect(decryptMessage(received(body, 10, 2), 6, ben)).rejects.toThrow();
    await expect(decryptMessage(received(body, 11, 2), 5, ben)).rejects.toThrow();
  });

  it("refuses a key that doesn't match the commitment", async () => {
    const ben = await device(2);
    const one = await encryptMessage("one", 5, 10, 1, [ben]);
    const two = await encryptMessage("two", 5, 10, 1, [ben]);
    const mixed = { ...received(one.body, 10, 2), key: two.body.keys["2"] };
    await expect(messageKey(mixed, ben)).rejects.toThrow("commitment");
  });

  it("can't be opened by a device it wasn't sent to", async () => {
    const ben = await device(2);
    const cyd = await device(3);
    const { body } = await encryptMessage("private", 5, 10, 1, [ben]);
    await expect(decryptMessage({ ...received(body, 10, 2) }, 5, { ...cyd, id: 2 })).rejects.toThrow();
  });

  it("gives the same safety code whatever the key order, and a new one when a key changes", async () => {
    const a = await device(1);
    const b = await device(2);
    const c = await device(3);
    const code = await safetyCode([a.public_key, b.public_key]);
    expect(code).toMatch(/^(\d{5} ){5}\d{5}$/);
    expect(await safetyCode([b.public_key, a.public_key])).toBe(code);
    expect(await safetyCode([a.public_key, c.public_key])).not.toBe(code);
  });

  it("restores a key from its backup, and only with the right passphrase", async () => {
    const pair = await generateDeviceKey();
    const backup = await makeBackup(pair.privateKey, "correct horse battery staple");
    await expect(openBackup(backup, "wrong")).rejects.toThrow();
    const restored = await openBackup(backup, "correct horse battery staple");
    expect(b64(await exportPublic(restored.publicKey))).toBe(b64(await exportPublic(pair.publicKey)));
  });

  it("writes a browser-made message for the Python side to check (DM_VECTOR_OUT)", async () => {
    const out = process.env.DM_VECTOR_OUT;
    if (!out) return;
    const ben = await device(4);
    const { body, key } = await encryptMessage("hello from the browser ☕", 77, 8, 1, [ben]);
    const pkcs8 = new Uint8Array(await crypto.subtle.exportKey("pkcs8", ben.privateKey));
    writeFileSync(out, JSON.stringify({ body, key: b64(key), pkcs8: b64(pkcs8), device_id: 4, conversation_id: 77, sender_id: 8 }));
  });
});

test("safety codes don't depend on the order keys arrive in, or on the locale", async () => {
  const keys = ["b", "A", "a", "ä", "B"];
  expect([...keys].sort(byCodeUnit)).toEqual(["A", "B", "a", "b", "ä"]);
  expect([...keys].sort(byCodeUnit)).toEqual([...keys].sort());
  expect(await safetyCode(keys)).toBe(await safetyCode([...keys].reverse()));
});
