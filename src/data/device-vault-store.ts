import { base64ToBytes, bytesToBase64 } from "./bytes";

const DB_NAME = "syncnote-vault";
const STORE_NAME = "device-keys";

export interface DeviceVaultStore {
  load(userId: string): Promise<Uint8Array | null>;
  save(userId: string, vaultKey: Uint8Array): Promise<void>;
  clear(userId: string): Promise<void>;
}

/** In-memory device key store used by tests and when IndexedDB is missing. */
export class MemoryDeviceVaultStore implements DeviceVaultStore {
  private readonly keys = new Map<string, Uint8Array>();

  async load(userId: string): Promise<Uint8Array | null> {
    const key = this.keys.get(userId);
    return key ? key.slice() : null;
  }

  async save(userId: string, vaultKey: Uint8Array): Promise<void> {
    this.keys.set(userId, vaultKey.slice());
  }

  async clear(userId: string): Promise<void> {
    this.keys.delete(userId);
  }
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB failed."));
  });
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB failed."));
  });
}

/**
 * Persists the unlocked vault key on this browser so a returning session
 * does not ask for the passphrase again. The key never leaves the device.
 */
export class IndexedDbDeviceVaultStore implements DeviceVaultStore {
  async load(userId: string): Promise<Uint8Array | null> {
    if (typeof indexedDB === "undefined") return null;
    try {
      const db = await openDatabase();
      const value = await requestToPromise(
        db.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get(userId),
      );
      db.close();
      return typeof value === "string" ? base64ToBytes(value) : null;
    } catch {
      return null;
    }
  }

  async save(userId: string, vaultKey: Uint8Array): Promise<void> {
    if (typeof indexedDB === "undefined") return;
    try {
      const db = await openDatabase();
      await requestToPromise(
        db
          .transaction(STORE_NAME, "readwrite")
          .objectStore(STORE_NAME)
          .put(bytesToBase64(vaultKey), userId),
      );
      db.close();
    } catch {
      // Device persistence is best-effort; the session can still stay unlocked.
    }
  }

  async clear(userId: string): Promise<void> {
    if (typeof indexedDB === "undefined") return;
    try {
      const db = await openDatabase();
      await requestToPromise(
        db.transaction(STORE_NAME, "readwrite").objectStore(STORE_NAME).delete(userId),
      );
      db.close();
    } catch {
      // Ignore missing storage.
    }
  }
}
