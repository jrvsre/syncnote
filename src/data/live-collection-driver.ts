import type {
  FirestoreDoc,
  FirestoreDriver,
  FirestoreSnapshot,
  FirestoreWrite,
  StoredRecord,
} from "./firestore-driver";

interface LiveCollection {
  docs: Map<string, StoredRecord> | null;
  subscribers: number;
}

/**
 * Serves `list` from the latest live snapshot while a collection is
 * subscribed, so validations do not re-read Firestore on every save.
 * Local writes update that snapshot as soon as they succeed.
 */
export class LiveCollectionDriver implements FirestoreDriver {
  private readonly live = new Map<string, LiveCollection>();
  readonly subscribe?: FirestoreDriver["subscribe"];

  constructor(private readonly inner: FirestoreDriver) {
    if (inner.subscribe) {
      this.subscribe = (path, listener, onError) =>
        this.watch(path, listener, onError);
    }
  }

  private watch(
    path: string,
    listener: (snapshot: FirestoreSnapshot) => void,
    onError?: (error: Error) => void,
  ): () => void {
    const entry = this.live.get(path) ?? { docs: null, subscribers: 0 };
    entry.subscribers += 1;
    this.live.set(path, entry);

    const unsubscribe = this.inner.subscribe!(
      path,
      (snapshot) => {
        entry.docs = new Map(snapshot.docs.map((doc) => [doc.id, doc.data]));
        listener(snapshot);
      },
      (error) => {
        entry.docs = null;
        onError?.(error);
      },
    );

    let active = true;
    return () => {
      if (!active) return;
      active = false;
      unsubscribe();
      entry.subscribers -= 1;
      if (entry.subscribers === 0) this.live.delete(path);
    };
  }

  private snapshotOf(path: string): Map<string, StoredRecord> | null {
    return this.live.get(path)?.docs ?? null;
  }

  /** Applies a finished write unless a live snapshot already replaced the view. */
  private patch(
    write: FirestoreWrite,
    before: Map<string, StoredRecord> | null,
  ): void {
    const docs = this.snapshotOf(write.path);
    if (!docs || docs !== before) return;
    if (write.type === "set") docs.set(write.id, write.data);
    else docs.delete(write.id);
  }

  async list(path: string): Promise<FirestoreDoc[]> {
    const docs = this.live.get(path)?.docs;
    if (!docs) return this.inner.list(path);
    return Array.from(docs, ([id, data]) => ({ id, data }));
  }

  async listFromCache(path: string): Promise<FirestoreDoc[] | null> {
    const docs = this.live.get(path)?.docs;
    if (docs) {
      return Array.from(docs, ([id, data]) => ({ id, data }));
    }
    return this.inner.listFromCache?.(path) ?? null;
  }

  get(path: string, id: string): Promise<FirestoreDoc | null> {
    return this.inner.get(path, id);
  }

  async set(path: string, id: string, data: StoredRecord): Promise<void> {
    const before = this.snapshotOf(path);
    await this.inner.set(path, id, data);
    this.patch({ type: "set", path, id, data }, before);
  }

  async delete(path: string, id: string): Promise<void> {
    const before = this.snapshotOf(path);
    await this.inner.delete(path, id);
    this.patch({ type: "delete", path, id }, before);
  }

  async commit(writes: FirestoreWrite[]): Promise<void> {
    const before = writes.map((write) => this.snapshotOf(write.path));
    await this.inner.commit(writes);
    writes.forEach((write, index) => this.patch(write, before[index]));
  }
}
