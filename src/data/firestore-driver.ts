/**
 * Thin document-store abstraction over Cloud Firestore.
 *
 * `FirebaseRepository` depends on this interface instead of importing the
 * Firebase SDK directly, so unit tests can exercise it against an in-memory
 * driver (`MemoryFirestoreDriver`) without touching a real project.
 */
export type StoredRecord = Record<string, unknown>;

export interface FirestoreDoc {
  id: string;
  data: StoredRecord;
}

export type FirestoreWrite =
  | { type: "set"; path: string; id: string; data: StoredRecord }
  | { type: "delete"; path: string; id: string };

export interface FirestoreSnapshot {
  docs: FirestoreDoc[];
  /** True when the snapshot came from the local cache, not the server. */
  fromCache: boolean;
}

export interface FirestoreDriver {
  list(path: string): Promise<FirestoreDoc[]>;
  /**
   * Reads a collection from the local cache only. Returns null when the
   * cache cannot satisfy the query. An empty array means the cache is
   * present and currently has no documents.
   */
  listFromCache?(path: string): Promise<FirestoreDoc[] | null>;
  /** Reads one document. Returns null when it does not exist. */
  get(path: string, id: string): Promise<FirestoreDoc | null>;
  set(path: string, id: string, data: StoredRecord): Promise<void>;
  delete(path: string, id: string): Promise<void>;
  /** Applies all writes atomically (Firestore `writeBatch`). */
  commit(writes: FirestoreWrite[]): Promise<void>;
  /**
   * Optional live updates for a collection. Production uses Firestore
   * `onSnapshot`; the in-memory test driver notifies after each write.
   */
  subscribe?(
    path: string,
    listener: (snapshot: FirestoreSnapshot) => void,
    onError?: (error: Error) => void,
  ): () => void;
}
