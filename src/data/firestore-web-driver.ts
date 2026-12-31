import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  getDocsFromCache,
  onSnapshot,
  setDoc,
  writeBatch,
} from "firebase/firestore";
import type { Firestore } from "firebase/firestore";

import { getFirebaseDb } from "./firebase-client";
import type {
  FirestoreDoc,
  FirestoreDriver,
  FirestoreSnapshot,
  FirestoreWrite,
  StoredRecord,
} from "./firestore-driver";

const MAX_BATCH_WRITES = 500;

/**
 * Cloud Firestore implementation of `FirestoreDriver`.
 *
 * Paths look like `users/{uid}/folders`; the document id is always the folder
 * or note id, so records never duplicate it in their fields.
 */
export class WebFirestoreDriver implements FirestoreDriver {
  private readonly getDb: () => Firestore;

  constructor(getDb: () => Firestore = getFirebaseDb) {
    this.getDb = getDb;
  }

  async list(path: string): Promise<FirestoreDoc[]> {
    const snapshot = await getDocs(collection(this.getDb(), path));
    return snapshot.docs.map((item) => ({
      id: item.id,
      data: item.data(),
    }));
  }

  async listFromCache(path: string): Promise<FirestoreDoc[] | null> {
    try {
      const snapshot = await getDocsFromCache(collection(this.getDb(), path));
      return snapshot.docs.map((item) => ({
        id: item.id,
        data: item.data(),
      }));
    } catch {
      return null;
    }
  }

  async get(path: string, id: string): Promise<FirestoreDoc | null> {
    const snapshot = await getDoc(doc(this.getDb(), path, id));
    if (!snapshot.exists()) return null;
    return { id: snapshot.id, data: snapshot.data() };
  }

  async set(path: string, id: string, data: StoredRecord): Promise<void> {
    await setDoc(doc(this.getDb(), path, id), data);
  }

  async delete(path: string, id: string): Promise<void> {
    await deleteDoc(doc(this.getDb(), path, id));
  }

  async commit(writes: FirestoreWrite[]): Promise<void> {
    if (writes.length === 0) return;
    if (writes.length > MAX_BATCH_WRITES) {
      throw new Error(
        `The operation exceeds the maximum of ${MAX_BATCH_WRITES} writes per batch.`,
      );
    }

    const db = this.getDb();
    const batch = writeBatch(db);
    for (const write of writes) {
      const reference = doc(db, write.path, write.id);
      if (write.type === "set") {
        batch.set(reference, write.data);
      } else {
        batch.delete(reference);
      }
    }
    await batch.commit();
  }

  subscribe(
    path: string,
    listener: (snapshot: FirestoreSnapshot) => void,
    onError?: (error: Error) => void,
  ): () => void {
    return onSnapshot(
      collection(this.getDb(), path),
      (snapshot) => {
        listener({
          docs: snapshot.docs.map((item) => ({
            id: item.id,
            data: item.data(),
          })),
          fromCache: snapshot.metadata.fromCache,
        });
      },
      (error) => {
        onError?.(error);
      },
    );
  }
}
