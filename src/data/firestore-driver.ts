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

export interface FirestoreDriver {
  list(path: string): Promise<FirestoreDoc[]>;
  set(path: string, id: string, data: StoredRecord): Promise<void>;
  delete(path: string, id: string): Promise<void>;
  /** Applies all writes atomically (Firestore `writeBatch`). */
  commit(writes: FirestoreWrite[]): Promise<void>;
}
