import type { TextMark } from "@/domain/notes";

import type { FirestoreDriver } from "./firestore-driver";
import {
  decryptSharedNote,
  encryptSharedNote,
  generateShareKey,
} from "./share-crypto";

export interface CreatedShare {
  id: string;
  key: Uint8Array;
}

export interface SharedNote {
  content: string;
  marks: TextMark[];
}

export interface ShareStore {
  createShare(
    ownerId: string,
    payload: SharedNote,
    now?: string,
    newId?: () => string,
  ): Promise<CreatedShare>;
  readShare(shareId: string, key: Uint8Array): Promise<SharedNote>;
}

function defaultShareId(): string {
  return crypto.randomUUID();
}

/** Public read-only copies of one note. The decryption key stays in the URL hash. */
export class FirestoreShareStore implements ShareStore {
  constructor(private readonly driver: FirestoreDriver) {}

  async createShare(
    ownerId: string,
    payload: SharedNote,
    now = new Date().toISOString(),
    newId: () => string = defaultShareId,
  ): Promise<CreatedShare> {
    const id = newId();
    const key = generateShareKey();
    const ciphertext = await encryptSharedNote(id, key, payload);
    await this.driver.set("shares", id, {
      ownerId,
      enc: 1,
      ciphertext,
      createdAt: now,
    });
    return { id, key };
  }

  async readShare(shareId: string, key: Uint8Array): Promise<SharedNote> {
    const doc = await this.driver.get("shares", shareId);
    if (!doc || typeof doc.data.ciphertext !== "string") {
      throw new Error("This shared note is not available.");
    }
    return decryptSharedNote(shareId, key, doc.data.ciphertext);
  }
}
