/**
 * This browser's DM device: its key pair kept in IndexedDB (never sent
 * anywhere), registered with the server by its public half.
 *
 * One device per account per browser. Losing site data loses the key;
 * a recovery backup (passphrase-encrypted, kept on the server) restores it.
 */
import api from "@/lib/api";
import {
  b64,
  exportPublic,
  generateDeviceKey,
  makeBackup,
  openBackup,
  type Backup,
  type MyDevice,
} from "@/lib/dmCrypto";

const DB_NAME = "radshift-dm";
const STORE = "devices";

type Stored = { username: string; name: string; privateKey: CryptoKey; publicKey: CryptoKey };

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: "username" });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("The key store failed."));
  });
}

async function withStore<T>(mode: IDBTransactionMode, run: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const req = run(db.transaction(STORE, mode).objectStore(STORE));
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error("The key store failed."));
    });
  } finally {
    db.close();
  }
}

function newName(): string {
  return b64(crypto.getRandomValues(new Uint8Array(18))).replace(/\+/g, "-").replace(/\//g, "_");
}

async function register(stored: Stored): Promise<MyDevice> {
  const publicRaw = await exportPublic(stored.publicKey);
  const res = await api.put("/dm/devices", { device_key: stored.name, public_key: b64(publicRaw) });
  return { id: res.data.id as number, privateKey: stored.privateKey, publicRaw };
}

export async function storedDevice(username: string): Promise<Stored | undefined> {
  return withStore<Stored | undefined>("readonly", (s) => s.get(username) as IDBRequest<Stored | undefined>);
}

/** This browser's device, registered (again, harmlessly) with the server; undefined if not set up. */
export async function loadDevice(username: string): Promise<MyDevice | undefined> {
  const stored = await storedDevice(username);
  return stored ? register(stored) : undefined;
}

export async function setUpDevice(username: string): Promise<MyDevice> {
  const pair = await generateDeviceKey();
  const stored: Stored = { username, name: newName(), privateKey: pair.privateKey, publicKey: pair.publicKey };
  await withStore("readwrite", (s) => s.put(stored));
  return register(stored);
}

export async function serverBackup(): Promise<Backup | null> {
  const res = await api.get("/dm/backup");
  return (res.data?.backup as Backup | null) ?? null;
}

/** Bring back the backed-up key on this browser. Throws on a wrong passphrase. */
export async function restoreDevice(username: string, passphrase: string): Promise<MyDevice> {
  const backup = await serverBackup();
  if (!backup) throw new Error("No recovery backup saved");
  const pair = await openBackup(backup, passphrase);
  const stored: Stored = { username, name: newName(), privateKey: pair.privateKey, publicKey: pair.publicKey };
  await withStore("readwrite", (s) => s.put(stored));
  return register(stored);
}

export const MIN_PASSPHRASE = 12;

export async function saveBackup(username: string, passphrase: string): Promise<void> {
  if (passphrase.length < MIN_PASSPHRASE) throw new Error(`Use at least ${MIN_PASSPHRASE} characters`);
  const stored = await storedDevice(username);
  if (!stored) throw new Error("Set up encrypted messages on this device first");
  await api.put("/dm/backup", await makeBackup(stored.privateKey, passphrase));
}
