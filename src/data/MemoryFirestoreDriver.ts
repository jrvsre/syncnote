import type {
  FirestoreDoc,
  FirestoreDriver,
  FirestoreSnapshot,
  FirestoreWrite,
  StoredRecord,
} from "./firestore-driver";

function cloneRecord(data: StoredRecord): StoredRecord {
  return JSON.parse(JSON.stringify(data)) as StoredRecord;
}

/**
 * In-memory `FirestoreDriver` for unit tests.
 *
 * `commit` applies every write only after it succeeds as a block, mirroring
 * Firestore's atomic `writeBatch`. Set `failNextCommit` to simulate a failed
 * migration without leaving partial data behind.
 */
export class MemoryFirestoreDriver implements FirestoreDriver {
  private readonly collections = new Map<string, Map<string, StoredRecord>>();
  private readonly listeners = new Map<
    string,
    Set<(snapshot: FirestoreSnapshot) => void>
  >();
  failNextCommit = false;
  failNextWrite = false;

  private collection(path: string): Map<string, StoredRecord> {
    let store = this.collections.get(path);
    if (!store) {
      store = new Map();
      this.collections.set(path, store);
    }
    return store;
  }

  async list(path: string): Promise<FirestoreDoc[]> {
    const store = this.collections.get(path);
    if (!store) return [];
    return Array.from(store.entries()).map(([id, data]) => ({
      id,
      data: cloneRecord(data),
    }));
  }

  async listFromCache(path: string): Promise<FirestoreDoc[] | null> {
    const store = this.collections.get(path);
    if (!store) return [];
    return Array.from(store.entries()).map(([id, data]) => ({
      id,
      data: cloneRecord(data),
    }));
  }

  async get(path: string, id: string): Promise<FirestoreDoc | null> {
    const data = this.collections.get(path)?.get(id);
    if (!data) return null;
    return { id, data: cloneRecord(data) };
  }

  async set(path: string, id: string, data: StoredRecord): Promise<void> {
    if (this.failNextWrite) {
      this.failNextWrite = false;
      throw new Error("Simulated Firestore write failure");
    }
    this.collection(path).set(id, cloneRecord(data));
    this.notify(path);
  }

  async delete(path: string, id: string): Promise<void> {
    if (this.failNextWrite) {
      this.failNextWrite = false;
      throw new Error("Simulated Firestore delete failure");
    }
    this.collections.get(path)?.delete(id);
    this.notify(path);
  }

  async commit(writes: FirestoreWrite[]): Promise<void> {
    if (this.failNextCommit) {
      this.failNextCommit = false;
      throw new Error("Simulated Firestore batch failure");
    }
    for (const write of writes) {
      if (write.type === "set") {
        this.collection(write.path).set(write.id, cloneRecord(write.data));
      } else {
        this.collections.get(write.path)?.delete(write.id);
      }
    }
    for (const path of new Set(writes.map((write) => write.path))) {
      this.notify(path);
    }
  }

  subscribe(
    path: string,
    listener: (snapshot: FirestoreSnapshot) => void,
  ): () => void {
    let pathListeners = this.listeners.get(path);
    if (!pathListeners) {
      pathListeners = new Set();
      this.listeners.set(path, pathListeners);
    }
    pathListeners.add(listener);
    void this.list(path).then((docs) => {
      listener({ docs, fromCache: false });
    });
    return () => {
      pathListeners?.delete(listener);
    };
  }

  private notify(path: string): void {
    const pathListeners = this.listeners.get(path);
    if (!pathListeners || pathListeners.size === 0) return;
    void this.list(path).then((docs) => {
      const snapshot = { docs, fromCache: false };
      for (const listener of pathListeners) listener(snapshot);
    });
  }

  /** Test helper: raw snapshot of a collection. */
  dump(path: string): Record<string, StoredRecord> {
    const store = this.collections.get(path);
    if (!store) return {};
    return Object.fromEntries(
      Array.from(store.entries()).map(([id, data]) => [id, cloneRecord(data)]),
    );
  }

  /** Clears every collection and failure flag between tests. */
  reset(): void {
    this.collections.clear();
    this.listeners.clear();
    this.failNextCommit = false;
    this.failNextWrite = false;
  }
}
