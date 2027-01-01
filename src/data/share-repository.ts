import type { TextMark } from "@/domain/notes";
import {
  isShareExpired,
  resolveShareExpiresAtMs,
  shareExpiresAtMs,
} from "@/domain/share-link";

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
  readShare(
    shareId: string,
    key: Uint8Array,
    nowMs?: number,
  ): Promise<SharedNote>;
}

function defaultShareId(): string {
  return crypto.randomUUID();
}

function createdAtMs(now: string): number {
  const parsed = Date.parse(now);
  return Number.isFinite(parsed) ? parsed : Date.now();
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
      expiresAtMs: shareExpiresAtMs(createdAtMs(now)),
    });
    return { id, key };
  }

  async readShare(
    shareId: string,
    key: Uint8Array,
    nowMs = Date.now(),
  ): Promise<SharedNote> {
    let doc;
    try {
      doc = await this.driver.get("shares", shareId);
    } catch (error) {
      await this.deleteExpiredShare(shareId);
      throw error;
    }
    if (!doc || typeof doc.data.ciphertext !== "string") {
      throw new Error("This shared note is not available.");
    }
    const expiresAtMs = resolveShareExpiresAtMs(
      doc.data.expiresAtMs,
      doc.data.createdAt,
    );
    if (expiresAtMs === null || isShareExpired(expiresAtMs, nowMs)) {
      await this.deleteExpiredShare(shareId);
      throw new Error("This shared note is not available.");
    }
    return decryptSharedNote(shareId, key, doc.data.ciphertext);
  }

  private async deleteExpiredShare(shareId: string): Promise<void> {
    try {
      await this.driver.delete("shares", shareId);
    } catch {
      // Live copies stay put: only the owner, or anyone after expiry, may delete.
    }
  }
}
