/**
 * End-to-end encryption for direct messages, in the browser (WebCrypto).
 *
 * The format is specified in the backend's app/dm/README.md; its Python
 * twin is tests/dm/e2e_client.py there, and __tests__/lib/test_dmCrypto
 * decrypts a message that Python made, so the two can't drift apart.
 *
 * Per message: a fresh AES-256-GCM key K encrypts {"t": text}; K is wrapped
 * for every device (ephemeral ECDH P-256 + HKDF-SHA256 + AES-GCM, like
 * HPKE); SHA-256(label || K) is the commitment that makes reports checkable.
 */

// Made on use, not at import (test environments install them late).
const enc = { encode: (text: string) => new TextEncoder().encode(text) };
const dec = { decode: (bytes: ArrayBuffer) => new TextDecoder().decode(bytes) };

export const PROTOCOL = "rs-dm-v1";
const WRAP_INFO = `${PROTOCOL} wrap:`;
const commitLabel = () => enc.encode(`${PROTOCOL} key commitment`);
export const BACKUP_ITERATIONS = 600_000;

export type DeviceKey = { id: number; public_key: string };
export type WrappedKey = { epk: string; iv: string; wk: string };
export type EncryptedMessage = {
  id: number;
  sender_id: number;
  ciphertext: string;
  iv: string;
  commitment: string;
  key: WrappedKey | null;
};
export type OutgoingMessage = {
  device_id: number;
  ciphertext: string;
  iv: string;
  commitment: string;
  keys: Record<string, WrappedKey>;
};
export type MyDevice = { id: number; privateKey: CryptoKey; publicRaw: Uint8Array };

const subtle = () => globalThis.crypto.subtle;

/** Every byte array handed to WebCrypto goes through here: a plain ArrayBuffer copy. */
function buf(bytes: Uint8Array): ArrayBuffer {
  return bytes.slice().buffer as ArrayBuffer;
}

export function b64(bytes: Uint8Array): string {
  let text = "";
  for (const byte of bytes) text += String.fromCharCode(byte);
  return btoa(text);
}

export function unb64(text: string): Uint8Array {
  const raw = atob(text.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

function random(n: number): Uint8Array {
  return globalThis.crypto.getRandomValues(new Uint8Array(n));
}

export function additionalData(conversationId: number, senderId: number): Uint8Array {
  return enc.encode(`${PROTOCOL}:${conversationId}:${senderId}`);
}

export async function commitmentOf(key: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await subtle().digest("SHA-256", buf(concat(commitLabel(), key))));
}

export async function generateDeviceKey(): Promise<CryptoKeyPair> {
  // Extractable only so a recovery backup can be made (encrypted with a passphrase).
  return subtle().generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
}

export async function exportPublic(key: CryptoKey): Promise<Uint8Array> {
  return new Uint8Array(await subtle().exportKey("raw", key));
}

async function importPublic(raw: Uint8Array): Promise<CryptoKey> {
  return subtle().importKey("raw", buf(raw), { name: "ECDH", namedCurve: "P-256" }, false, []);
}

async function keyEncryptionKey(
  privateKey: CryptoKey,
  peerRaw: Uint8Array,
  epk: Uint8Array,
  devicePublic: Uint8Array,
  deviceId: number,
): Promise<CryptoKey> {
  const shared = await subtle().deriveBits({ name: "ECDH", public: await importPublic(peerRaw) }, privateKey, 256);
  const ikm = await subtle().importKey("raw", shared, "HKDF", false, ["deriveKey"]);
  return subtle().deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: buf(concat(epk, devicePublic)), info: buf(enc.encode(`${WRAP_INFO}${deviceId}`)) },
    ikm,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function wrap(contentKey: Uint8Array, device: DeviceKey): Promise<WrappedKey> {
  const devicePublic = unb64(device.public_key);
  const eph = await generateDeviceKey();
  const epk = await exportPublic(eph.publicKey);
  const kek = await keyEncryptionKey(eph.privateKey, devicePublic, epk, devicePublic, device.id);
  const iv = random(12);
  const wk = new Uint8Array(await subtle().encrypt({ name: "AES-GCM", iv: buf(iv) }, kek, buf(contentKey)));
  return { epk: b64(epk), iv: b64(iv), wk: b64(wk) };
}

export async function unwrap(wrapped: WrappedKey, me: MyDevice): Promise<Uint8Array> {
  const epk = unb64(wrapped.epk);
  const kek = await keyEncryptionKey(me.privateKey, epk, epk, me.publicRaw, me.id);
  return new Uint8Array(
    await subtle().decrypt({ name: "AES-GCM", iv: buf(unb64(wrapped.iv)) }, kek, buf(unb64(wrapped.wk))),
  );
}

export async function encryptMessage(
  text: string,
  conversationId: number,
  senderId: number,
  senderDeviceId: number,
  devices: DeviceKey[],
): Promise<{ body: OutgoingMessage; key: Uint8Array }> {
  const key = random(32);
  const iv = random(12);
  const aes = await subtle().importKey("raw", buf(key), "AES-GCM", false, ["encrypt"]);
  const ciphertext = new Uint8Array(
    await subtle().encrypt(
      { name: "AES-GCM", iv: buf(iv), additionalData: buf(additionalData(conversationId, senderId)) },
      aes,
      buf(enc.encode(JSON.stringify({ t: text }))),
    ),
  );
  const keys: Record<string, WrappedKey> = {};
  for (const device of devices) keys[String(device.id)] = await wrap(key, device);
  return {
    body: {
      device_id: senderDeviceId,
      ciphertext: b64(ciphertext),
      iv: b64(iv),
      commitment: b64(await commitmentOf(key)),
      keys,
    },
    key,
  };
}

/** The message's key, checked against its commitment (so a report of it will check out too). */
export async function messageKey(message: EncryptedMessage, me: MyDevice): Promise<Uint8Array> {
  if (!message.key) throw new Error("This message wasn't encrypted for this device");
  const key = await unwrap(message.key, me);
  const expected = unb64(message.commitment);
  const actual = await commitmentOf(key);
  if (expected.length !== actual.length || expected.some((byte, i) => byte !== actual[i])) {
    throw new Error("Message key doesn't match its commitment");
  }
  return key;
}

export async function decryptMessage(message: EncryptedMessage, conversationId: number, me: MyDevice): Promise<string> {
  const key = await messageKey(message, me);
  const aes = await subtle().importKey("raw", buf(key), "AES-GCM", false, ["decrypt"]);
  const plain = await subtle().decrypt(
    { name: "AES-GCM", iv: buf(unb64(message.iv)), additionalData: buf(additionalData(conversationId, message.sender_id)) },
    aes,
    buf(unb64(message.ciphertext)),
  );
  const parsed = JSON.parse(dec.decode(plain)) as { t?: unknown };
  if (typeof parsed.t !== "string") throw new Error("Malformed message");
  return parsed.t;
}

/** The same order on every device: a locale's own order could give two people different safety codes. */
export function byCodeUnit(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

/**
 * A code two people can compare in person: it changes whenever either one's
 * devices change. 30 digits in six groups, from SHA-256 of the sorted keys.
 */
export async function safetyCode(publicKeys: string[]): Promise<string> {
  const sorted = [...publicKeys].sort(byCodeUnit);
  const digest = new Uint8Array(await subtle().digest("SHA-256", buf(enc.encode(sorted.join(",")))));
  const groups: string[] = [];
  for (let i = 0; i < 6; i++) {
    const n = ((digest[i * 4] << 24) | (digest[i * 4 + 1] << 16) | (digest[i * 4 + 2] << 8) | digest[i * 4 + 3]) >>> 0;
    groups.push(String(n % 100000).padStart(5, "0"));
  }
  return groups.join(" ");
}

// ── Recovery backup: the private key, encrypted with a passphrase ──────────

export type Backup = { blob: string; salt: string; iv: string; iterations: number };

async function passphraseKey(passphrase: string, salt: Uint8Array, iterations: number): Promise<CryptoKey> {
  const base = await subtle().importKey("raw", buf(enc.encode(passphrase)), "PBKDF2", false, ["deriveKey"]);
  return subtle().deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: buf(salt), iterations },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function makeBackup(privateKey: CryptoKey, passphrase: string): Promise<Backup> {
  const pkcs8 = new Uint8Array(await subtle().exportKey("pkcs8", privateKey));
  const salt = random(16);
  const iv = random(12);
  const key = await passphraseKey(passphrase, salt, BACKUP_ITERATIONS);
  const blob = new Uint8Array(await subtle().encrypt({ name: "AES-GCM", iv: buf(iv) }, key, buf(pkcs8)));
  return { blob: b64(blob), salt: b64(salt), iv: b64(iv), iterations: BACKUP_ITERATIONS };
}

/** The key pair from a backup; throws if the passphrase is wrong. */
export async function openBackup(backup: Backup, passphrase: string): Promise<CryptoKeyPair> {
  const key = await passphraseKey(passphrase, unb64(backup.salt), backup.iterations);
  const pkcs8 = await subtle().decrypt({ name: "AES-GCM", iv: buf(unb64(backup.iv)) }, key, buf(unb64(backup.blob)));
  const privateKey = await subtle().importKey("pkcs8", pkcs8, { name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]);
  // The public half comes back out of the private key's JWK form.
  const jwk = await subtle().exportKey("jwk", privateKey);
  const publicKey = await subtle().importKey(
    "jwk",
    { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y, ext: true },
    { name: "ECDH", namedCurve: "P-256" },
    true,
    [],
  );
  return { privateKey, publicKey };
}
